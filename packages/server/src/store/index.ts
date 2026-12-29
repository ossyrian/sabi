/**
 * The data access layer: everything that the routes can do with stored data.
 * @module
 */
import { engine as openEngine } from "@sabi/core/db";

import { config } from "../config.ts";
import type { Transaction } from "../schemas/data.ts";
import { applyTransactions } from "./transactions.ts";

const engine = await openEngine({ engine: config.DATABASE_ENGINE, url: config.DATABASE_URL });
if (engine.engine === "powersync") {
  throw new Error("the PowerSync engine runs only in a browser");
}
const { instanceId, load, save, close, transaction, addRejectedWrite } = engine;

export type Store = ReturnType<typeof createStore>;

export function createStore() {
  return {
    instanceId,
    load,
    save,
    close,
    apply: async (transactions: readonly Transaction[]) =>
      applyTransactions({ transaction, addRejectedWrite }, transactions),
  };
}
