import Type from "typebox";
import { Value } from "typebox/value";

import { exerciseSchema } from "../types/exercise.ts";
import { muscleGroupSchema } from "../types/muscle-group.ts";
import { programSchema } from "../types/program.ts";
import { progressionSchema } from "../types/progression.ts";
import { rejectedWriteSchema } from "../types/rejected-write.ts";
import { sessionSchema } from "../types/session.ts";
import { describeMismatch, InvalidDataError, readAs } from "../validation/read-as.ts";
import { setColumnsSchema, workoutSetSchema } from "../types/workout-set.ts";
import { columnKinds, type ColumnKind, type TableName, type TableRows } from "./tables.ts";

const ROW_SCHEMAS = {
  muscle_groups: muscleGroupSchema,
  exercises: exerciseSchema,
  progressions: progressionSchema,
  programs: programSchema,
  sessions: sessionSchema,
  sets: workoutSetSchema,
  rejected_writes: rejectedWriteSchema,
};

const ONLY_KNOWN_COLUMNS = { additionalProperties: false };

const CHANGE_SCHEMAS = {
  muscle_groups: Type.Partial(muscleGroupSchema, ONLY_KNOWN_COLUMNS),
  exercises: Type.Partial(exerciseSchema, ONLY_KNOWN_COLUMNS),
  progressions: Type.Partial(progressionSchema, ONLY_KNOWN_COLUMNS),
  programs: Type.Partial(programSchema, ONLY_KNOWN_COLUMNS),
  sessions: Type.Partial(sessionSchema, ONLY_KNOWN_COLUMNS),
  sets: Type.Partial(setColumnsSchema, ONLY_KNOWN_COLUMNS),
  rejected_writes: Type.Partial(rejectedWriteSchema, ONLY_KNOWN_COLUMNS),
};

export type Cell = string | number | null;
export type Cells = Record<string, Cell>;

export type RowChanges = Readonly<Record<string, unknown>>;

function encodeCell(kind: ColumnKind, value: unknown): Cell {
  if (value === null || value === undefined) return null;
  if (kind === "json") return JSON.stringify(value);
  if (typeof value === "string" || typeof value === "number") return value;
  throw new Error(`not a ${kind} value: ${JSON.stringify(value)}`);
}

function decodeTimestamp(cell: string): string {
  const time = Date.parse(cell);
  return Number.isNaN(time) ? cell : new Date(time).toISOString();
}

function isRow<Table extends TableName>(table: Table, value: unknown): value is TableRows[Table] {
  return Value.Check(ROW_SCHEMAS[table], value);
}

function decodeCell(kind: ColumnKind | undefined, cell: unknown): unknown {
  if (cell === null || cell === undefined) return null;
  if (kind === "json" && typeof cell === "string") return JSON.parse(cell);
  if (kind === "integer") return Number(cell);
  if (kind === "timestamp" && typeof cell === "string") return decodeTimestamp(cell);
  return cell;
}

export function encode(table: TableName, row: RowChanges): Cells {
  const kinds = columnKinds(table);
  return Object.fromEntries(
    Object.entries(row).map(([column, value]) => [
      column,
      encodeCell(kinds.get(column) ?? "text", value),
    ]),
  );
}

export function decode<Table extends TableName>(
  table: Table,
  cells: Readonly<Record<string, unknown>>,
): TableRows[Table] {
  const values = [...columnKinds(table)].map(([column, kind]) => [
    column,
    decodeCell(kind, cells[column]),
  ]);
  const row: unknown = Object.fromEntries(values);
  if (isRow(table, row)) return row;
  throw new InvalidDataError(describeMismatch(ROW_SCHEMAS[table], row));
}

export function decodeChanges(
  table: TableName,
  cells: Readonly<Record<string, unknown>>,
): RowChanges {
  const kinds = columnKinds(table);
  const values = Object.entries(cells).map(([column, cell]) => [
    column,
    decodeCell(kinds.get(column), cell),
  ]);
  return readAs(CHANGE_SCHEMAS[table], Object.fromEntries(values));
}
