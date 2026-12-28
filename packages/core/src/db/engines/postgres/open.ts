import pg from "pg";

import type { Engine } from "../../engine.ts";
import { PostgresEngine } from "./engine.ts";
import { setUpPostgres } from "./setup.ts";

export type OpenedPostgres = {
  readonly engine: Engine;
  readonly instanceId: string;
  readonly close: () => Promise<void>;
};

function logLostConnection(error: Error): void {
  console.error("lost a database connection:", error.message);
}

export async function openPostgres(url: string): Promise<OpenedPostgres> {
  const pool = new pg.Pool({ connectionString: url });
  pool.on("error", logLostConnection);
  pool.on("connect", (client) => client.on("error", logLostConnection));
  const instanceId = await setUpPostgres(pool);
  return { engine: new PostgresEngine(pool), instanceId, close: async () => pool.end() };
}
