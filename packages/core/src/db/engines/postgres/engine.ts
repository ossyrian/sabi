/**
 * This module is the implementation of the Postgres engine. The `postgres` and `local` backends
 * both use it.
 * @module
 */
import { DrizzleQueryError, eq, getTableColumns, getTableName, sql } from "drizzle-orm";
import {
  boolean,
  check,
  pgTable,
  text,
  type PgColumn,
  type PgDatabase,
  type PgQueryResultHKT,
  type PgTable,
} from "drizzle-orm/pg-core";
import Type from "typebox";
import { Value } from "typebox/value";

import { DatabaseUnavailableError, RejectedRowError } from "../../../errors.ts";
import { SnapshotModel } from "../../../models/snapshot.ts";
import type { ExistingRows, SaveParams } from "../base.ts";
import type { PostgresEngine, Rows } from "./base.ts";
import { decodeColumns, decodeRow, requireTrainingTable } from "./columns.ts";
import * as tables from "./tables.ts";

type RowTable = PgTable & { readonly id: PgColumn };

const { rejectedWrites, ...trainingTables } = tables;
const TABLES = Object.values<RowTable>(trainingTables);
const ROWS_PER_INSERT = 500;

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

type PostgresTransaction = PgDatabase<PgQueryResultHKT>;

type Connection = {
  readonly engine: PostgresEngine["engine"];
  readonly transact: <Result>(
    work: (transaction: PostgresTransaction) => Promise<Result>,
  ) => Promise<Result>;
  readonly close: () => Promise<void>;
};

const PermanentErrorSchema = Type.Object({
  code: Type.String({ pattern: "^(?!E[A-Z_]+$|08|40|53|57|58)" }),
  message: Type.String(),
});

function classifyDriverError(cause: unknown): Error {
  return Value.Check(PermanentErrorSchema, cause)
    ? new RejectedRowError(cause.message, { cause })
    : new DatabaseUnavailableError(String(cause), { cause });
}

function hideDriverError(error: unknown): unknown {
  return error instanceof DrizzleQueryError ? classifyDriverError(error.cause) : error;
}

function findTable(name: string, candidates: readonly RowTable[]): RowTable {
  const [table] = candidates.filter((candidate) => getTableName(candidate) === name);
  if (!table) {
    throw new RejectedRowError(`unknown table: ${name}`);
  }
  return table;
}

function openRows(database: PostgresTransaction): Rows {
  return {
    upsert: async ({ table: name, id, cells }) => {
      const trainingTable = requireTrainingTable(name);
      const table = findTable(trainingTable, TABLES);
      await database
        .insert(table)
        .values(decodeRow(trainingTable, { ...cells, id }))
        .onConflictDoUpdate({
          target: table.id,
          set: decodeColumns(trainingTable, { ...cells, id }),
        });
    },
    update: async ({ table: name, id, cells }) => {
      const trainingTable = requireTrainingTable(name);
      const table = findTable(trainingTable, TABLES);
      await database
        .update(table)
        .set(decodeColumns(trainingTable, { ...cells, id }))
        .where(eq(table.id, id));
    },
    delete: async ({ table: name, id }) => {
      const table = findTable(name, [...TABLES, rejectedWrites]);
      await database.delete(table).where(eq(table.id, id));
    },
  };
}

async function readInstanceId(database: PostgresTransaction): Promise<string> {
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

async function saveBatch(database: PostgresTransaction, params: SaveRowsParams): Promise<void> {
  const { table, rows, existing } = params;
  const insert = database.insert(table).values([...rows]);
  const replaced = Object.keys(getTableColumns(table)).map(
    (column) => [column, sql`excluded.${sql.identifier(column)}`] as const,
  );
  await (existing === "keep"
    ? insert.onConflictDoNothing()
    : insert.onConflictDoUpdate({ target: table.id, set: Object.fromEntries(replaced) }));
}

async function saveRows(database: PostgresTransaction, params: SaveRowsParams): Promise<void> {
  for (let at = 0; at < params.rows.length; at += ROWS_PER_INSERT) {
    const rows = params.rows.slice(at, at + ROWS_PER_INSERT);
    await saveBatch(database, { ...params, rows });
  }
}

function rowsOf(snapshot: SaveParams["snapshot"], table: RowTable): readonly object[] {
  const rows: Readonly<Record<string, readonly object[]>> = snapshot;
  return rows[getTableName(table)] ?? [];
}

export async function createEngine(
  database: PostgresTransaction,
  connection: Connection,
): Promise<PostgresEngine> {
  const transact: Connection["transact"] = async (work) => {
    try {
      return await connection.transact(work);
    } catch (error) {
      throw hideDriverError(error);
    }
  };
  return {
    close: connection.close,
    transaction: async (work) => transact(async (transaction) => work(openRows(transaction))),
    addRejectedWrite: async (rejected) =>
      transact(async (transaction) => {
        await transaction.insert(rejectedWrites).values(rejected);
      }),
    engine: connection.engine,
    instanceId: await readInstanceId(database),

    load: async () =>
      transact(async (transaction) => {
        const rows: Record<string, unknown[]> = {};
        for (const table of TABLES) {
          rows[getTableName(table)] = await transaction.select().from(table).orderBy(table.id);
        }
        return Value.Parse(SnapshotModel, rows);
      }),

    save: async ({ snapshot, existing }) =>
      transact(async (transaction) => {
        for (const table of TABLES) {
          await saveRows(transaction, { table, rows: rowsOf(snapshot, table), existing });
        }
      }),
  };
}
