import type { CommonPowerSyncDatabase } from "@powersync/common";
import {
  DrizzleAppSchema,
  wrapPowerSyncWithDrizzle,
  type PowerSyncSQLiteDatabase,
} from "@powersync/drizzle-driver";
import { PowerSyncDatabase, WASQLiteVFS } from "@powersync/web";
import { eq, getTableName, inArray, type Query } from "drizzle-orm";
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import { Value } from "typebox/value";

import { toError } from "../../../errors/explain-error.ts";
import { snapshotSchema, type Snapshot } from "../../../types/snapshot.ts";
import type { Engine, ExistingRows } from "../../engine.ts";
import { PowerSyncSync } from "./sync.ts";
import * as tables from "./tables.ts";

type RowTable = SQLiteTable & { readonly id: SQLiteColumn };

const ROWS_PER_INSERT = 500;
const TABLES = Object.values<RowTable>(tables);

export const powerSyncSchema = new DrizzleAppSchema(tables);

export type Transaction = Parameters<Parameters<PowerSyncSQLiteDatabase["transaction"]>[0]>[0];

export type WatchParams<Row> = {
  readonly query: { toSQL(): Query; execute(): Promise<Row[]> };
  readonly onRows: (rows: readonly Row[]) => void;
  readonly onError: (error: Error) => void;
};

export type PowerSyncEngine = Engine & {
  watch<Row>(params: WatchParams<Row>): () => void;
  readonly database: PowerSyncSQLiteDatabase;
  readonly sync: PowerSyncSync;
};

export type SaveRowsParams = {
  readonly table: RowTable;
  readonly rows: readonly { readonly id: string }[];
  readonly existing: ExistingRows;
};

type RowsParams = Omit<SaveRowsParams, "existing">;

async function insertRows(transaction: Transaction, { table, rows }: RowsParams): Promise<void> {
  if (rows.length > 0) {
    await transaction.insert(table).values([...rows]);
  }
}

async function updateRows(transaction: Transaction, { table, rows }: RowsParams): Promise<void> {
  for (const row of rows) {
    await transaction.update(table).set(row).where(eq(table.id, row.id));
  }
}

async function saveBatch(transaction: Transaction, params: SaveRowsParams): Promise<void> {
  const { table, rows, existing } = params;
  const ids = rows.map(({ id }) => id);
  const stored = await transaction
    .select({ id: table.id })
    .from(table)
    .where(inArray(table.id, ids));
  const storedIds = new Set(stored.map(({ id }) => id));
  await insertRows(transaction, { table, rows: rows.filter(({ id }) => !storedIds.has(id)) });
  if (existing === "replace") {
    await updateRows(transaction, { table, rows: rows.filter(({ id }) => storedIds.has(id)) });
  }
}

export async function saveRows(transaction: Transaction, params: SaveRowsParams): Promise<void> {
  for (let at = 0; at < params.rows.length; at += ROWS_PER_INSERT) {
    const rows = params.rows.slice(at, at + ROWS_PER_INSERT);
    await saveBatch(transaction, { ...params, rows });
  }
}

function rowsOf(snapshot: Snapshot, table: RowTable): SaveRowsParams["rows"] {
  const rows: Readonly<Record<string, SaveRowsParams["rows"]>> = snapshot;
  return rows[getTableName(table)] ?? [];
}

export function createPowerSyncEngine(powerSync: CommonPowerSyncDatabase): PowerSyncEngine {
  const database = wrapPowerSyncWithDrizzle(powerSync);
  return {
    database,
    sync: new PowerSyncSync(powerSync),

    watch: ({ query, onRows, onError }) => {
      const subscription = new AbortController();
      const { signal } = subscription;
      const reportError = (thrown: unknown): void => {
        onError(toError(thrown));
      };
      const publish: typeof onRows = (rows) => {
        if (!signal.aborted) {
          onRows(rows);
        }
      };
      const readRows = async (): Promise<void> => {
        try {
          publish(await query.execute());
        } catch (error) {
          reportError(error);
        }
      };
      const listen = async (): Promise<void> => {
        try {
          const { sql, params } = query.toSQL();
          const watched = await powerSync.resolveTables(sql, params);
          const handler = { onChange: readRows, onError: reportError };
          powerSync.onChange(handler, { tables: watched, signal, triggerImmediate: true });
        } catch (error) {
          reportError(error);
        }
      };
      void listen();
      return () => {
        subscription.abort();
      };
    },

    load: async () =>
      database.transaction(async (transaction) => {
        const rows: Record<string, unknown[]> = {};
        for (const table of TABLES) {
          rows[getTableName(table)] = await transaction.select().from(table).orderBy(table.id);
        }
        return Value.Parse(snapshotSchema, rows);
      }),

    save: async ({ snapshot, existing }) =>
      database.transaction(async (transaction) => {
        for (const table of TABLES) {
          await saveRows(transaction, { table, rows: rowsOf(snapshot, table), existing });
        }
      }),
  };
}

export function openPowerSync(): PowerSyncEngine {
  return createPowerSyncEngine(
    new PowerSyncDatabase({
      schema: powerSyncSchema,
      database: { dbFilename: "sabi.db", vfs: WASQLiteVFS.IDBBatchAtomicVFS },
    }),
  );
}
