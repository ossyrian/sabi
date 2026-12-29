import type { Exercise } from "@sabi/core/models/exercise";
import type { MuscleGroup } from "@sabi/core/models/muscle-group";
import type { Prescription } from "@sabi/core/models/program";

import * as copy from "../copy.generated.ts";
import { findExercise, library } from "../db/library.ts";

const PRESET_NAMES = {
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
  const presets = Object.entries(PRESET_NAMES).map(([id, name]) => ({ id, name }));
  return [...presets, ...library.customMuscleGroups];
}

function variantLabel(exercise: Exercise, variantId: string | null): string {
  const variant = exercise.variants.find(({ id }) => id === variantId);
  return variant
    ? copy.shared_exercise_with_variant({ exercise: exercise.name, variant: variant.name })
    : exercise.name;
}

export function exerciseLabel(choice: Pick<Prescription, "exercise_id" | "variant_id">): string {
  const exercise = findExercise(choice.exercise_id);
  return exercise ? variantLabel(exercise, choice.variant_id) : copy.shared_unknown_exercise;
}
