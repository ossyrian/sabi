/**
 * This module is the part of the PowerSync engine that finds, inserts, updates and deletes rows.
 * @module
 */
import type { PowerSyncSQLiteDatabase } from "@powersync/drizzle-driver";
import { and, eq, getTableColumns, isNull, sql, type SQL } from "drizzle-orm";
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import Type from "typebox";
import { Value } from "typebox/value";

import { WorkoutSetModel } from "../../../models/workout-set.ts";
import type { FindParams, LocalRows, StoredRow, StoredTable } from "./base.ts";
import * as tables from "./tables.ts";
import { findHistory, findLastEntries, isVariantUsed } from "./training-queries.ts";

export type Transaction = Parameters<Parameters<PowerSyncSQLiteDatabase["transaction"]>[0]>[0];
export type Database = PowerSyncSQLiteDatabase | Transaction;

export type RowTable = SQLiteTable & { readonly id: SQLiteColumn };

const TABLES: Readonly<Record<StoredTable, RowTable>> = {
  muscle_groups: tables.muscleGroups,
  exercises: tables.exercises,
  progressions: tables.progressions,
  programs: tables.programs,
  sessions: tables.sessions,
  sets: tables.sets,
  rejected_writes: tables.rejectedWrites,
};

const WorkoutSets = Type.Array(WorkoutSetModel);

function checkRows(table: StoredTable, stored: unknown): unknown {
  return table === "sets" ? Value.Parse(WorkoutSets, stored) : stored;
}

function findColumn(table: RowTable, name: string): SQLiteColumn {
  const column = getTableColumns(table)[name];
  if (!column) {
    throw new Error(`no such column: ${name}`);
  }
  return column;
}

function matches(table: RowTable, where: object | undefined): SQL {
  const conditions = Object.entries({ ...where }).map(([name, value]) => {
    const column = findColumn(table, name);
    return value === null ? isNull(column) : eq(column, value);
  });
  return and(...conditions) ?? sql`true`;
}

function requireCondition(table: RowTable, where: object): SQL {
  if (Object.keys(where).length === 0) {
    throw new Error("name the rows to change");
  }
  return matches(table, where);
}

export function openRows(database: Database): LocalRows {
  return {
    find: async <Table extends StoredTable>(params: FindParams<Table>) => {
      const { table: name, where, orderBy = "id" } = params;
      const table = TABLES[name];
      const stored = await database
        .select()
        .from(table)
        .where(matches(table, where))
        .orderBy(sql`${findColumn(table, String(orderBy))} collate nocase`);
      return checkRows(name, stored) as StoredRow<Table>[];
    },
    insert: async ({ table, rows }) => {
      if (rows.length > 0) {
        await database.insert(TABLES[table]).values([...rows]);
      }
    },
    update: async ({ table: name, where, changes }) => {
      const table = TABLES[name];
      await database.update(table).set(changes).where(requireCondition(table, where));
    },
    delete: async ({ table: name, where }) => {
      const table = TABLES[name];
      await database.delete(table).where(requireCondition(table, where));
    },
    findHistory: async () => findHistory(database),
    findLastEntries: async (choice) => findLastEntries(database, choice),
    isVariantUsed: async (variantId) => isVariantUsed(database, variantId),
  };
}
