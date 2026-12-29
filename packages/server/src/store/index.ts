/**
 * The store is the data access layer of the server. Routes read and write all stored data through
 * it.
 * @module
 */
import type { SaveParams } from "@sabi/core/db/base";
import type { Snapshot } from "@sabi/core/models/snapshot";

import type { Transaction, TransactionResult } from "../schemas/data.ts";
import { openEngine, type EngineOptions } from "./engine.ts";
import { applyTransactions } from "./transactions.ts";

export type Store = {
  readonly instanceId: string;
  readonly load: () => Promise<Snapshot>;
  readonly save: (params: SaveParams) => Promise<void>;
  readonly apply: (transactions: readonly Transaction[]) => Promise<TransactionResult[]>;
  readonly close: () => Promise<void>;
};

let store: Promise<Store> | null = null;

async function openStore(options: EngineOptions): Promise<Store> {
  const engine = await openEngine(options);
  return {
    instanceId: engine.instanceId,
    load: engine.load,
    save: engine.save,
    apply: async (transactions) => applyTransactions(engine, transactions),
    close: engine.close,
  };
}

/** Opens the engine on the first call. Later calls return the same store and ignore the argument. */
export async function createStore(engine: EngineOptions): Promise<Store> {
  store ??= openStore(engine);
  return store;
}
