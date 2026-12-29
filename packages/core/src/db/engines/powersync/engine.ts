/**
 * This module is the implementation of the PowerSync engine. The engine stores rows in SQLite in
 * the browser, and PowerSync syncs them with the server.
 * @module
 */
import type { CommonPowerSyncDatabase } from "@powersync/common";
import { DrizzleAppSchema, wrapPowerSyncWithDrizzle } from "@powersync/drizzle-driver";
import { eq, getTableName, inArray } from "drizzle-orm";
import { Value } from "typebox/value";

import { SnapshotModel } from "../../../models/snapshot.ts";
import type { ExistingRows, SaveParams } from "../base.ts";
import type { PowerSyncEngine } from "./base.ts";
import { openRows, type RowTable, type Transaction } from "./rows.ts";
import * as tables from "./tables.ts";

const ROWS_PER_INSERT = 500;
const { rejectedWrites: _rejectedWrites, ...trainingTables } = tables;
const TABLES = Object.values<RowTable>(trainingTables);

export const powerSyncSchema = new DrizzleAppSchema(tables);

type SaveRowsParams = {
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

async function saveRows(transaction: Transaction, params: SaveRowsParams): Promise<void> {
  for (let at = 0; at < params.rows.length; at += ROWS_PER_INSERT) {
    const rows = params.rows.slice(at, at + ROWS_PER_INSERT);
    await saveBatch(transaction, { ...params, rows });
  }
}

function rowsOf(snapshot: SaveParams["snapshot"], table: RowTable): SaveRowsParams["rows"] {
  const rows: Readonly<Record<string, SaveRowsParams["rows"]>> = snapshot;
  return rows[getTableName(table)] ?? [];
}

export function createEngine(powerSync: CommonPowerSyncDatabase): PowerSyncEngine {
  const database = wrapPowerSyncWithDrizzle(powerSync);
  const localRows = openRows(database);
  return {
    engine: "powersync",
    powerSync,
    rows: localRows,

    transaction: async (work) =>
      database.transaction(async (transaction) => work(openRows(transaction))),

    watch: ({ tables: watched, read, onResult, onError }) => {
      const subscription = new AbortController();
      const { signal } = subscription;
      const publish: typeof onResult = (result) => {
        if (!signal.aborted) {
          onResult(result);
        }
      };
      const onChange = async (): Promise<void> => {
        try {
          publish(await read(localRows));
        } catch (error) {
          onError(error);
        }
      };
      powerSync.onChange({ onChange }, { tables: [...watched], signal, triggerImmediate: true });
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
        return Value.Parse(SnapshotModel, rows);
      }),

    save: async ({ snapshot, existing }) =>
      database.transaction(async (transaction) => {
        for (const table of TABLES) {
          await saveRows(transaction, { table, rows: rowsOf(snapshot, table), existing });
        }
      }),
  };
}
