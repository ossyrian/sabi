/**
 * A snapshot is all the training data in a database: the rows of every table that has a model.
 * @module
 */
import Type, { type Static } from "typebox";

import { ExerciseModel } from "./exercise.ts";
import { MuscleGroupModel } from "./muscle-group.ts";
import { ProgramModel } from "./program.ts";
import { ProgressionModel } from "./progression.ts";
import { SessionModel } from "./session.ts";
import { WorkoutSetModel } from "./workout-set.ts";

export const SnapshotModel = Type.Object({
  muscle_groups: Type.Array(MuscleGroupModel),
  exercises: Type.Array(ExerciseModel),
  progressions: Type.Array(ProgressionModel),
  programs: Type.Array(ProgramModel),
  sessions: Type.Array(SessionModel),
  sets: Type.Array(WorkoutSetModel),
});

export const TableNameModel = Type.KeyOf(SnapshotModel);

export type Snapshot = Static<typeof SnapshotModel>;
export type TableName = Static<typeof TableNameModel>;
