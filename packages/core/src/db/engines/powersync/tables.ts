import { customType, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { StaticDecode, TSchema } from "typebox";
import { Value } from "typebox/value";

import { json as jsonText } from "../../../io/json.ts";
import { exerciseSchema } from "../../../types/exercise.ts";
import { programSchema } from "../../../types/program.ts";
import { sessionSchema } from "../../../types/session.ts";
import { setColumnsSchema } from "../../../types/workout-set.ts";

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
  variants: json(exerciseSchema.properties.variants).notNull(),
  muscle_groups: json(exerciseSchema.properties.muscle_groups).notNull(),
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
  sessions: json(programSchema.properties.sessions).notNull(),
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
    blocks: json(sessionSchema.properties.blocks).notNull(),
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
    entries: json(setColumnsSchema.properties.entries).notNull(),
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
