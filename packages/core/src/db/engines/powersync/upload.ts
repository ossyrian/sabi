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

async function takeTransactions(database: CommonPowerSyncDatabase): Promise<QueuedTransaction[]> {
  const taken: QueuedTransaction[] = [];
  let operations = 0;
  for await (const transaction of database.getCrudTransactions()) {
    taken.push(transaction);
    operations += transaction.crud.length;
    if (taken.length === MOST_TRANSACTIONS_PER_REQUEST) break;
    if (operations >= ENOUGH_OPERATIONS_PER_REQUEST) break;
  }
  return taken;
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
  if (result.status === "fatal_error") return !result.requires_client_handling;
  return result.status === "success";
}

export async function uploadTransactions(
  database: CommonPowerSyncDatabase,
  send: SendTransactions,
): Promise<void> {
  const queued = await takeTransactions(database);
  if (queued.length === 0) return;
  const results = await send(queued.map(toCrudTransaction));
  if (results.length !== queued.length) {
    throw new Error(`expected ${queued.length} results: got ${results.length}`);
  }
  const firstUnsettled = results.findIndex((result) => !isSettled(result));
  const settledCount = firstUnsettled === -1 ? results.length : firstUnsettled;
  await queued[settledCount - 1]?.complete();

  const blocking = results[settledCount];
  if (blocking && blocking.status !== "not_attempted") {
    throw new Error(`the server did not store a change: ${JSON.stringify(blocking)}`);
  }
}
