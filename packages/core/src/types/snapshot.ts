import Type, { type Static } from "typebox";

import { exerciseSchema } from "./exercise.ts";
import { muscleGroupSchema } from "./muscle-group.ts";
import { programSchema } from "./program.ts";
import { progressionSchema } from "./progression.ts";
import { rejectedWriteSchema } from "./rejected-write.ts";
import { sessionSchema } from "./session.ts";
import { workoutSetSchema } from "./workout-set.ts";

export const snapshotVersionSchema = Type.Literal(1);

export const snapshotSchema = Type.Object({
  muscle_groups: Type.Array(muscleGroupSchema),
  exercises: Type.Array(exerciseSchema),
  progressions: Type.Array(progressionSchema),
  programs: Type.Array(programSchema),
  sessions: Type.Array(sessionSchema),
  sets: Type.Array(workoutSetSchema),
  rejected_writes: Type.Array(rejectedWriteSchema),
});

export const tableNameSchema = Type.KeyOf(snapshotSchema);

export type Snapshot = Static<typeof snapshotSchema>;
export type TableName = Static<typeof tableNameSchema>;
