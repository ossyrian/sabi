import { fileURLToPath } from "node:url";

import { getTableColumns, getTableName, sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { boolean, check, pgTable, text, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import pg from "pg";
import { Value } from "typebox/value";

import { snapshotSchema, type Snapshot } from "../../../types/snapshot.ts";
import type { Engine, ExistingRows } from "../../engine.ts";
import * as tables from "./tables.ts";

type RowTable = PgTable & { readonly id: PgColumn };

const TABLES = Object.values<RowTable>(tables);
const ROWS_PER_INSERT = 500;
const MIGRATIONS = fileURLToPath(new URL("./migrations", import.meta.url));

export const sabiInstance = pgTable(
  "sabi_instance",
  {
    id: text()
      .notNull()
      .default(sql`gen_random_uuid()::text`),
    singleton: boolean().primaryKey().default(true),
  },
  (table) => [check("sabi_instance_singleton_check", sql`${table.singleton}`)],
);

export type PostgresEngine = Engine & {
  readonly instanceId: string;
  transact<Result>(work: (transaction: NodePgDatabase) => Promise<Result>): Promise<Result>;
  close(): Promise<void>;
};

function logLostConnection(error: Error): void {
  console.error("lost a database connection:", error.message);
}

async function prepareDatabase(database: NodePgDatabase): Promise<string> {
  await migrate(database, { migrationsFolder: MIGRATIONS });
  await database.insert(sabiInstance).values({}).onConflictDoNothing();
  const [instance] = await database.select().from(sabiInstance);
  if (!instance) {
    throw new Error("the database has no instance id");
  }
  return instance.id;
}

type SaveRowsParams = {
  readonly table: RowTable;
  readonly rows: readonly object[];
  readonly existing: ExistingRows;
};

async function saveBatch(database: NodePgDatabase, params: SaveRowsParams): Promise<void> {
  const { table, rows, existing } = params;
  const insert = database.insert(table).values([...rows]);
  const replaced = Object.keys(getTableColumns(table)).map(
    (column) => [column, sql`excluded.${sql.identifier(column)}`] as const,
  );
  await (existing === "keep"
    ? insert.onConflictDoNothing()
    : insert.onConflictDoUpdate({ target: table.id, set: Object.fromEntries(replaced) }));
}

async function saveRows(database: NodePgDatabase, params: SaveRowsParams): Promise<void> {
  for (let at = 0; at < params.rows.length; at += ROWS_PER_INSERT) {
    const rows = params.rows.slice(at, at + ROWS_PER_INSERT);
    await saveBatch(database, { ...params, rows });
  }
}

function rowsOf(snapshot: Snapshot, table: RowTable): readonly object[] {
  const rows: Readonly<Record<string, readonly object[]>> = snapshot;
  return rows[getTableName(table)] ?? [];
}

export async function openPostgres(url: string): Promise<PostgresEngine> {
  const pool = new pg.Pool({ connectionString: url });
  pool.on("error", logLostConnection);
  pool.on("connect", (client) => client.on("error", logLostConnection));
  const instanceId = await prepareDatabase(drizzle(pool));

  const transact: PostgresEngine["transact"] = async (work) => {
    const client = await pool.connect();
    try {
      return await drizzle(client).transaction(work, { isolationLevel: "repeatable read" });
    } finally {
      client.release();
    }
  };

  return {
    instanceId,
    transact,
    close: async () => pool.end(),

    load: async () =>
      transact(async (transaction) => {
        const rows: Record<string, unknown[]> = {};
        for (const table of TABLES) {
          rows[getTableName(table)] = await transaction.select().from(table).orderBy(table.id);
        }
        return Value.Parse(snapshotSchema, rows);
      }),

    save: async ({ snapshot, existing }) =>
      transact(async (transaction) => {
        for (const table of TABLES) {
          await saveRows(transaction, { table, rows: rowsOf(snapshot, table), existing });
        }
      }),
  };
}
