/**
 * This module opens the database engine of the store.
 * @module
 */
import { engine } from "@sabi/core/db";
import type { PostgresEngine } from "@sabi/core/db/postgres/base";

export type EngineOptions = Parameters<typeof engine>[0];

export async function openEngine(options: EngineOptions): Promise<PostgresEngine> {
  const opened = await engine(options);
  if (opened.engine === "powersync") {
    throw new Error("the PowerSync engine runs only in a browser");
  }
  return opened;
}
