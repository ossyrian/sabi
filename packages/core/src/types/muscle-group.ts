import Type, { type Static } from "typebox";

import { id, name, timestamp } from "./fields.ts";

export const muscleGroupSchema = Type.Object({ id, name, created_at: timestamp });

export type MuscleGroup = Static<typeof muscleGroupSchema>;

export const MUSCLE_GROUP_PRESET_IDS = [
  "chest",
  "shoulders",
  "rear-delts",
  "triceps",
  "biceps",
  "forearms",
  "upper-back",
  "lats",
  "traps",
  "lower-back",
  "core",
  "glutes",
  "quads",
  "hamstrings",
  "adductors",
  "calves",
] as const;

export type MuscleGroupPresetId = (typeof MUSCLE_GROUP_PRESET_IDS)[number];
