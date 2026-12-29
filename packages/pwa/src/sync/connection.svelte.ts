/**
 * This module is the connection between the PWA and a server. It stores the address of the server,
 * starts and stops sync, and reports the state of sync.
 * @module
 */
import { createSubscriber } from "svelte/reactivity";
import Type, { type Static } from "typebox";
import { Value } from "typebox/value";

import { engine, powerSync } from "../db/connection.ts";
import { ServerError, type ServerProblem } from "../errors/server-error.ts";
import {
  mergeSnapshot,
  fetchCredentials,
  sendTransactions,
  type ServerAddress,
} from "./server-client.ts";
import { uploadTransactions } from "./upload.ts";

const STORAGE_KEY = "sabi.server";

const ServerSchema = Type.Object({
  url: Type.String({ minLength: 1 }),
  access_token: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  instance_id: Type.String({ minLength: 1 }),
});

type Server = Static<typeof ServerSchema>;
type ConnectedServer = Server & { readonly access_token: string };

function readServer(): Server | null {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === null ? null : Value.Parse(ServerSchema, JSON.parse(stored));
}

let knownServer = $state.raw(readServer());

function rememberServer(server: Server): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(server));
  knownServer = server;
}

function isConnected(server: Server | null): server is ConnectedServer {
  return server !== null && server.access_token !== null;
}

let lastProblem = $state.raw<ServerProblem | null>(null);

function problemOf(error: unknown): ServerProblem | null {
  return error instanceof ServerError ? error.problem : null;
}

async function trackProblem<Result>(call: Promise<Result>): Promise<Result> {
  try {
    const result = await call;
    lastProblem = null;
    return result;
  } catch (error) {
    lastProblem = problemOf(error);
    throw error;
  }
}

async function fetchSyncToken(server: ConnectedServer): Promise<string> {
  const { token, instance_id: instanceId } = await fetchCredentials(server);
  if (instanceId !== server.instance_id) {
    throw new ServerError({ code: "new_database" });
  }
  return token;
}

async function openConnection(server: ConnectedServer): Promise<void> {
  let token: string | null = null;
  await powerSync.connect({
    powerSyncEndpoint: `${server.url}/powersync`,
    authenticator: {
      resolveCredentials: async () => {
        token ??= await trackProblem(fetchSyncToken(server));
        return token;
      },
      invalidateCredentials: () => {
        token = null;
      },
    },
    upload: async ({ database }) =>
      uploadTransactions(database, async (transactions) =>
        trackProblem(sendTransactions(server, transactions)),
      ),
  });
}

const subscribeToStatus = createSubscriber((update) =>
  powerSync.registerListener({ statusChanged: update }),
);

export type SyncState = {
  readonly isConnected: boolean;
  readonly isTransferring: boolean;
  readonly error: Error | null;
};

export const sync = {
  get serverUrl(): string | null {
    return isConnected(knownServer) ? knownServer.url : null;
  },
  get state(): SyncState {
    subscribeToStatus();
    const status = powerSync.currentStatus;
    return {
      isConnected: status.connected,
      isTransferring: [status.uploading, status.downloading].some(Boolean),
      error: [status.uploadError, status.downloadError].find(Boolean) ?? null,
    };
  },
  get problem(): ServerProblem | null {
    return lastProblem;
  },
};

export async function resumeSync(): Promise<void> {
  if (isConnected(knownServer)) {
    await openConnection(knownServer);
  }
}

function isOtherDatabase(server: Server | null, instanceId: string): boolean {
  return server !== null && server.instance_id !== instanceId;
}

export async function connectToServer(address: ServerAddress): Promise<void> {
  const url = address.url.replace(/\/+$/, "");
  const target = { url, access_token: address.access_token };
  const { instance_id: instanceId } = await fetchCredentials(target);
  if (isOtherDatabase(knownServer, instanceId)) {
    await mergeSnapshot(target, await engine.load());
    await powerSync.disconnectAndClear();
  }
  const server = { ...target, instance_id: instanceId };
  rememberServer(server);
  await openConnection(server);
}

export async function disconnectFromServer(): Promise<void> {
  if (knownServer) {
    rememberServer({ ...knownServer, access_token: null });
  }
  await powerSync.disconnect();
}
