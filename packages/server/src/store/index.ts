/**
 * The data access layer: everything that the routes can do with stored data.
 * @module
 */
import { engine as openEngine } from "@sabi/core/db";
import type { PostgresEngine } from "@sabi/core/db/postgres/base";

import type { Transaction, TransactionResult } from "../schemas/data.ts";
import { applyTransactions } from "./transactions.ts";

type EngineOptions = Parameters<typeof openEngine>[0];

export class Store {
  readonly instanceId: string;
  readonly load: PostgresEngine["load"];
  readonly save: PostgresEngine["save"];
  readonly close: PostgresEngine["close"];
  readonly #engine: PostgresEngine;

  constructor(engine: PostgresEngine) {
    this.instanceId = engine.instanceId;
    this.load = engine.load;
    this.save = engine.save;
    this.close = engine.close;
    this.#engine = engine;
  }

  static async open(options: EngineOptions): Promise<Store> {
    const engine = await openEngine(options);
    if (engine.dialect !== "postgres") {
      throw new Error(`the server needs a Postgres database: got ${engine.dialect}`);
    }
    return new Store(engine);
  }

  async apply(transactions: readonly Transaction[]): Promise<TransactionResult[]> {
    return applyTransactions(this.#engine, transactions);
  }
}
