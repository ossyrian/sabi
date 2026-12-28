import {
  MUSCLE_GROUP_PRESET_IDS,
  type MuscleGroup,
  type MuscleGroupPresetId,
  type Prescription,
} from "@sabi/core";

import * as copy from "../copy.generated.ts";
import { findExercise, library } from "../db/library.ts";

const PRESET_NAMES: Readonly<Record<MuscleGroupPresetId, string>> = {
  chest: copy.muscle_group_chest,
  shoulders: copy.muscle_group_shoulders,
  "rear-delts": copy.muscle_group_rear_delts,
  triceps: copy.muscle_group_triceps,
  biceps: copy.muscle_group_biceps,
  forearms: copy.muscle_group_forearms,
  "upper-back": copy.muscle_group_upper_back,
  lats: copy.muscle_group_lats,
  traps: copy.muscle_group_traps,
  "lower-back": copy.muscle_group_lower_back,
  core: copy.muscle_group_core,
  glutes: copy.muscle_group_glutes,
  quads: copy.muscle_group_quads,
  hamstrings: copy.muscle_group_hamstrings,
  adductors: copy.muscle_group_adductors,
  calves: copy.muscle_group_calves,
};

export function listMuscleGroups(): Pick<MuscleGroup, "id" | "name">[] {
  const presets = MUSCLE_GROUP_PRESET_IDS.map((id) => ({ id, name: PRESET_NAMES[id] }));
  return [...presets, ...library.customMuscleGroups];
}

export function exerciseLabel(choice: Pick<Prescription, "exercise_id" | "variant_id">): string {
  const exercise = findExercise(choice.exercise_id);
  if (!exercise) return copy.shared_unknown_exercise;
  const variant = exercise.variants.find(({ id }) => id === choice.variant_id);
  return variant
    ? copy.shared_exercise_with_variant({ exercise: exercise.name, variant: variant.name })
    : exercise.name;
}
