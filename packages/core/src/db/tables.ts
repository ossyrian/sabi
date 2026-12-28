import type { Exercise } from "../types/exercise.ts";
import type { MuscleGroup } from "../types/muscle-group.ts";
import type { Program } from "../types/program.ts";
import type { Progression } from "../types/progression.ts";
import type { RejectedWrite } from "../types/rejected-write.ts";
import type { Session } from "../types/session.ts";
import type { WorkoutSet } from "../types/workout-set.ts";

export type TableRows = {
  muscle_groups: MuscleGroup;
  exercises: Exercise;
  progressions: Progression;
  programs: Program;
  sessions: Session;
  sets: WorkoutSet;
  rejected_writes: RejectedWrite;
};

export type TableName = keyof TableRows;

export const TABLE_NAMES = [
  "muscle_groups",
  "exercises",
  "progressions",
  "programs",
  "sessions",
  "sets",
  "rejected_writes",
] as const satisfies readonly TableName[];

export type ColumnKind = "text" | "integer" | "timestamp" | "json";

type TableColumns = {
  readonly [Table in TableName]: Readonly<
    Record<Exclude<keyof TableRows[Table], "id">, ColumnKind>
  >;
};

export const TABLE_COLUMNS: TableColumns = {
  muscle_groups: { name: "text", created_at: "timestamp" },
  exercises: {
    name: "text",
    notes: "text",
    variants: "json",
    muscle_groups: "json",
    created_at: "timestamp",
    archived_at: "timestamp",
  },
  progressions: { name: "text", expression: "text", created_at: "timestamp" },
  programs: { name: "text", notes: "text", sessions: "json", created_at: "timestamp" },
  sessions: {
    name: "text",
    program_id: "text",
    planned_session_id: "text",
    started_at: "timestamp",
    ended_at: "timestamp",
    blocks: "json",
  },
  sets: {
    session_id: "text",
    block_id: "text",
    position: "integer",
    type: "text",
    entries: "json",
    completed_at: "timestamp",
  },
  rejected_writes: {
    error_code: "text",
    message: "text",
    operations: "text",
    rejected_at: "timestamp",
  },
};

export function columnKinds(table: TableName): ReadonlyMap<string, ColumnKind> {
  return new Map([["id", "text"], ...Object.entries(TABLE_COLUMNS[table])]);
}
