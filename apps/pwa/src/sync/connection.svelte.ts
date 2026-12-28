import { API_ROUTES, loadSnapshot, readAs } from "@sabi/core";
import { createSubscriber } from "svelte/reactivity";
import Type, { type Static } from "typebox";

import { engine, powerSync } from "../db/connection.ts";
import {
  mergeSnapshot,
  fetchCredentials,
  ServerError,
  sendTransactions,
  type ServerAddress,
  type ServerProblem,
} from "./server-client.ts";

const STORAGE_KEY = "sabi.server";

const serverSchema = Type.Object({
  url: Type.String({ minLength: 1 }),
  access_token: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  instance_id: Type.String({ minLength: 1 }),
});

type Server = Static<typeof serverSchema>;
type ConnectedServer = Server & { readonly access_token: string };

function readServer(): Server | null {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === null ? null : readAs(serverSchema, JSON.parse(stored));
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

async function trackProblem<Result>(call: Promise<Result>): Promise<Result> {
  try {
    const result = await call;
    lastProblem = null;
    return result;
  } catch (error) {
    lastProblem = error instanceof ServerError ? error.problem : null;
    throw error;
  }
}

async function fetchSyncToken(server: ConnectedServer): Promise<string> {
  const { token, instance_id } = await fetchCredentials(server);
  if (instance_id !== server.instance_id) throw new ServerError({ code: "new_database" });
  return token;
}

async function openConnection(server: ConnectedServer): Promise<void> {
  await powerSync.connect({
    powerSyncUrl: `${server.url}${API_ROUTES.powersync}`,
    fetchToken: async () => trackProblem(fetchSyncToken(server)),
    sendTransactions: async (transactions) => trackProblem(sendTransactions(server, transactions)),
  });
}

const subscribeToState = createSubscriber((update) => powerSync.onChange(update));

export const sync = {
  get serverUrl(): string | null {
    return isConnected(knownServer) ? knownServer.url : null;
  },
  get state(): typeof powerSync.state {
    subscribeToState();
    return powerSync.state;
  },
  get problem(): ServerProblem | null {
    return lastProblem;
  },
};

export async function resumeSync(): Promise<void> {
  if (isConnected(knownServer)) await openConnection(knownServer);
}

export async function connectToServer(address: ServerAddress): Promise<void> {
  const url = address.url.replace(/\/+$/, "");
  const target = { url, access_token: address.access_token };
  const { instance_id } = await fetchCredentials(target);
  if (knownServer && knownServer.instance_id !== instance_id) {
    await mergeSnapshot(target, await loadSnapshot(engine));
    await powerSync.disconnect({ rows: "delete" });
  }
  const server = { ...target, instance_id };
  rememberServer(server);
  await openConnection(server);
}

export async function disconnectFromServer(): Promise<void> {
  if (knownServer) rememberServer({ ...knownServer, access_token: null });
  await powerSync.disconnect({ rows: "keep" });
}
