/**
 * Postgres inside this process, for tests and local development. The URL is `memory://`, which
 * keeps nothing, or a directory.
 * @module
 */
import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import type { PostgresEngine } from "../postgres/base.ts";
import { createEngine } from "../postgres/engine.ts";

const MIGRATIONS = fileURLToPath(new URL("../postgres/migrations", import.meta.url));

export async function engine(url: string): Promise<PostgresEngine> {
  const database = drizzle(url);
  await migrate(database, { migrationsFolder: MIGRATIONS });
  return createEngine(database, {
    engine: "local",
    transact: async (work) => database.transaction(work, { isolationLevel: "repeatable read" }),
    close: async () => database.$client.close(),
  });
}
