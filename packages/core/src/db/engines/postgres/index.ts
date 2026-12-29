import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

import { DatabaseUnavailableError } from "../../../errors.ts";
import type { PostgresEngine } from "./base.ts";
import { createEngine } from "./engine.ts";

const LONGEST_WAIT_FOR_CONNECTION_MS = 5000;
const MIGRATIONS = fileURLToPath(new URL("./migrations", import.meta.url));

function logLostConnection(error: Error): void {
  console.error("lost a database connection:", error.message);
}

async function connect(pool: pg.Pool): Promise<pg.PoolClient> {
  try {
    return await pool.connect();
  } catch (cause) {
    throw new DatabaseUnavailableError(String(cause), { cause });
  }
}

export async function engine(url: string): Promise<PostgresEngine> {
  const pool = new pg.Pool({
    connectionString: url,
    connectionTimeoutMillis: LONGEST_WAIT_FOR_CONNECTION_MS,
  });
  pool.on("error", logLostConnection);
  pool.on("connect", (client) => client.on("error", logLostConnection));
  const database = drizzle(pool);
  await migrate(database, { migrationsFolder: MIGRATIONS });
  return createEngine(database, {
    engine: "postgres",
    transact: async (work) => {
      const client = await connect(pool);
      try {
        return await drizzle(client).transaction(work, { isolationLevel: "repeatable read" });
      } finally {
        client.release();
      }
    },
    close: async () => pool.end(),
  });
}
