import type {
  CommonPowerSyncDatabase,
  CrudTransaction as QueuedTransaction,
} from "@powersync/common";

import {
  MOST_TRANSACTIONS_PER_REQUEST,
  type CrudTransaction,
  type TransactionResult,
} from "../../../api/schemas/data.ts";

const ENOUGH_OPERATIONS_PER_REQUEST = 500;

export type SendTransactions = (
  transactions: readonly CrudTransaction[],
) => Promise<readonly TransactionResult[]>;

type Queue = AsyncIterator<QueuedTransaction>;

function isFull(taken: readonly QueuedTransaction[]): boolean {
  const operations = taken.flatMap(({ crud }) => crud).length;
  return (
    taken.length >= MOST_TRANSACTIONS_PER_REQUEST || operations >= ENOUGH_OPERATIONS_PER_REQUEST
  );
}

async function takeNext(
  queue: Queue,
  taken: readonly QueuedTransaction[],
): Promise<readonly QueuedTransaction[]> {
  const next = await queue.next();
  return next.done ? taken : takeUntilFull(queue, [...taken, next.value]);
}

async function takeUntilFull(
  queue: Queue,
  taken: readonly QueuedTransaction[],
): Promise<readonly QueuedTransaction[]> {
  return isFull(taken) ? taken : takeNext(queue, taken);
}

function toCrudTransaction({ crud }: QueuedTransaction): CrudTransaction {
  return {
    crud: crud.map(({ id, op, table, opData }) => ({
      id,
      op,
      table,
      ...(opData ? { op_data: opData } : {}),
    })),
  };
}

function isSettled(result: TransactionResult): boolean {
  if (result.status === "fatal_error") {
    return !result.requires_client_handling;
  }
  return result.status === "success";
}

function countSettled(results: readonly TransactionResult[]): number {
  const firstUnsettled = results.findIndex((result) => !isSettled(result));
  return firstUnsettled === -1 ? results.length : firstUnsettled;
}

function requireEveryResult(sentCount: number, results: readonly TransactionResult[]): void {
  if (results.length !== sentCount) {
    throw new Error(`expected ${sentCount} results: got ${results.length}`);
  }
}

function requireNotBlocked(unsettled: readonly TransactionResult[]): void {
  const [blocking] = unsettled.slice(0, 1).filter(({ status }) => status !== "not_attempted");
  if (blocking) {
    throw new Error(`the server did not store a change: ${JSON.stringify(blocking)}`);
  }
}

async function sendQueued(
  queued: readonly QueuedTransaction[],
  send: SendTransactions,
): Promise<void> {
  const results = await send(queued.map(toCrudTransaction));
  requireEveryResult(queued.length, results);
  const settledCount = countSettled(results);
  await queued.slice(0, settledCount).at(-1)?.complete();
  requireNotBlocked(results.slice(settledCount));
}

export async function uploadTransactions(
  database: CommonPowerSyncDatabase,
  send: SendTransactions,
): Promise<void> {
  const queue = database.getCrudTransactions()[Symbol.asyncIterator]();
  const queued = await takeUntilFull(queue, []);
  if (queued.length > 0) {
    await sendQueued(queued, send);
  }
}

export type SyncServer = {
  readonly powerSyncUrl: string;
  readonly fetchToken: () => Promise<string>;
  readonly sendTransactions: SendTransactions;
};

export type SyncState = {
  readonly isConnected: boolean;
  readonly isTransferring: boolean;
  readonly error: Error | null;
};

export class PowerSyncSync {
  readonly #database: CommonPowerSyncDatabase;
  #token: string | null = null;

  constructor(database: CommonPowerSyncDatabase) {
    this.#database = database;
  }

  get state(): SyncState {
    const { connected, uploading, downloading, uploadError, downloadError } =
      this.#database.currentStatus;
    return {
      isConnected: connected,
      isTransferring: [uploading, downloading].some(Boolean),
      error: [uploadError, downloadError].find(Boolean) ?? null,
    };
  }

  onChange(listener: () => void): () => void {
    return this.#database.registerListener({ statusChanged: listener });
  }

  async connect(server: SyncServer): Promise<void> {
    this.#token = null;
    await this.#database.connect({
      powerSyncEndpoint: server.powerSyncUrl,
      authenticator: {
        resolveCredentials: async () => {
          this.#token ??= await server.fetchToken();
          return this.#token;
        },
        invalidateCredentials: () => {
          this.#token = null;
        },
      },
      upload: async ({ database }) => uploadTransactions(database, server.sendTransactions),
    });
  }

  async disconnect({ rows }: { readonly rows: "keep" | "delete" }): Promise<void> {
    if (rows === "keep") {
      await this.#database.disconnect();
    } else {
      await this.#database.disconnectAndClear();
    }
  }
}
