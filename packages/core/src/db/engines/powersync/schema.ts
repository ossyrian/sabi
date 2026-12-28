import { column, Schema, Table } from "@powersync/common";

import { TABLE_COLUMNS, TABLE_NAMES, type ColumnKind, type TableName } from "../../tables.ts";

const SQLITE_TYPES = {
  text: column.text,
  integer: column.integer,
  timestamp: column.text,
  json: column.text,
} as const satisfies Record<ColumnKind, unknown>;

const TABLE_INDEXES: Partial<Record<TableName, Record<string, string[]>>> = {
  sets: { by_session: ["session_id"] },
  sessions: { by_start: ["started_at"] },
};

function defineTable(table: TableName): Table {
  const columns = Object.entries(TABLE_COLUMNS[table]).map(
    ([name, kind]) => [name, SQLITE_TYPES[kind]] as const,
  );
  return new Table(Object.fromEntries(columns), { indexes: TABLE_INDEXES[table] ?? {} });
}

export const powerSyncSchema = new Schema(
  Object.fromEntries(TABLE_NAMES.map((table) => [table, defineTable(table)])),
);
