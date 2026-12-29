import { customType, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import Type, { type StaticDecode, type TSchema } from "typebox";
import { Value } from "typebox/value";

import { json as jsonText } from "../../../codecs/json.ts";
import { ExerciseModel } from "../../../models/exercise.ts";
import { ProgramModel } from "../../../models/program.ts";
import { SessionModel } from "../../../models/session.ts";
import { SetEntryModel } from "../../../models/workout-set.ts";

const instant = customType<{ data: string; driverData: string }>({
  dataType: () => "text",
  fromDriver: (stored) => new Date(stored).toISOString(),
});

function json<Schema extends TSchema>(schema: Schema) {
  return customType<{ data: StaticDecode<Schema>; driverData: string }>({
    dataType: () => "text",
    fromDriver: (stored) => Value.Decode(jsonText(schema), stored),
    toDriver: (value) => Value.Encode(jsonText(schema), value),
  })();
}

export const muscleGroups = sqliteTable("muscle_groups", {
  id: text().primaryKey(),
  name: text().notNull(),
  created_at: instant().notNull(),
});

export const exercises = sqliteTable("exercises", {
  id: text().primaryKey(),
  name: text().notNull(),
  notes: text(),
  variants: json(ExerciseModel.properties.variants).notNull(),
  muscle_groups: json(ExerciseModel.properties.muscle_groups).notNull(),
  created_at: instant().notNull(),
  archived_at: instant(),
});

export const progressions = sqliteTable("progressions", {
  id: text().primaryKey(),
  name: text().notNull(),
  expression: text().notNull(),
  created_at: instant().notNull(),
});

export const programs = sqliteTable("programs", {
  id: text().primaryKey(),
  name: text().notNull(),
  notes: text(),
  sessions: json(ProgramModel.properties.sessions).notNull(),
  created_at: instant().notNull(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    program_id: text(),
    planned_session_id: text(),
    started_at: instant().notNull(),
    ended_at: instant(),
    blocks: json(SessionModel.properties.blocks).notNull(),
  },
  (table) => [index("by_start").on(table.started_at)],
);

export const sets = sqliteTable(
  "sets",
  {
    id: text().primaryKey(),
    session_id: text().notNull(),
    block_id: text().notNull(),
    position: integer().notNull(),
    type: text({ enum: ["single", "multi"] }).notNull(),
    entries: json(Type.Array(SetEntryModel, { minItems: 1 })).notNull(),
    completed_at: instant(),
  },
  (table) => [index("by_session").on(table.session_id)],
);

export const rejectedWrites = sqliteTable("rejected_writes", {
  id: text().primaryKey(),
  error_code: text().notNull(),
  message: text().notNull(),
  operations: text().notNull(),
  rejected_at: instant().notNull(),
});
