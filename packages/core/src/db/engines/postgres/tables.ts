import { customType, integer, pgTable, text } from "drizzle-orm/pg-core";
import Type, { type StaticDecode, type TSchema } from "typebox";
import { Value } from "typebox/value";

import { ExerciseModel } from "../../../models/exercise.ts";
import { ProgramModel } from "../../../models/program.ts";
import { SessionModel } from "../../../models/session.ts";
import { SetEntryModel } from "../../../models/workout-set.ts";

const instant = customType<{ data: string; driverData: string }>({
  dataType: () => "timestamptz",
  fromDriver: (stored) => new Date(stored).toISOString(),
});

function json<Schema extends TSchema>(schema: Schema) {
  return customType<{ data: StaticDecode<Schema> }>({
    dataType: () => "jsonb",
    fromDriver: (stored) => Value.Decode(schema, stored),
    toDriver: (value) => JSON.stringify(value),
  })();
}

export const muscleGroups = pgTable("muscle_groups", {
  id: text().primaryKey(),
  name: text().notNull(),
  created_at: instant().notNull(),
});

export const exercises = pgTable("exercises", {
  id: text().primaryKey(),
  name: text().notNull(),
  notes: text(),
  variants: json(ExerciseModel.properties.variants).notNull(),
  muscle_groups: json(ExerciseModel.properties.muscle_groups).notNull(),
  created_at: instant().notNull(),
  archived_at: instant(),
});

export const progressions = pgTable("progressions", {
  id: text().primaryKey(),
  name: text().notNull(),
  expression: text().notNull(),
  created_at: instant().notNull(),
});

export const programs = pgTable("programs", {
  id: text().primaryKey(),
  name: text().notNull(),
  notes: text(),
  sessions: json(ProgramModel.properties.sessions).notNull(),
  created_at: instant().notNull(),
});

export const sessions = pgTable("sessions", {
  id: text().primaryKey(),
  name: text().notNull(),
  program_id: text(),
  planned_session_id: text(),
  started_at: instant().notNull(),
  ended_at: instant(),
  blocks: json(SessionModel.properties.blocks).notNull(),
});

export const sets = pgTable("sets", {
  id: text().primaryKey(),
  session_id: text().notNull(),
  block_id: text().notNull(),
  position: integer().notNull(),
  type: text({ enum: ["single", "multi"] }).notNull(),
  entries: json(Type.Array(SetEntryModel, { minItems: 1 })).notNull(),
  completed_at: instant(),
});

export const rejectedWrites = pgTable("rejected_writes", {
  id: text().primaryKey(),
  error_code: text().notNull(),
  message: text().notNull(),
  operations: text().notNull(),
  rejected_at: instant().notNull(),
});
