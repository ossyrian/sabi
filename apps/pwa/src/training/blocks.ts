import type { Block, Prescription } from "@sabi/core/types/program";
import type { WorkoutSet } from "@sabi/core/types/workout-set";

import type { IdGenerator } from "./id-generator.ts";
import { blockSets, mapEntries } from "./sets.ts";

const DEFAULT_SETS = 3;
const DEFAULT_REST_SECONDS = 120;
const DEFAULT_REPS = { min: 8, max: 12 };

export type PickedExercise = Pick<Prescription, "exercise_id" | "variant_id" | "load">;

export function createBlock(picked: readonly PickedExercise[], newId: IdGenerator): Block {
  return {
    id: newId(),
    sets: DEFAULT_SETS,
    rest_seconds: DEFAULT_REST_SECONDS,
    exercises: picked.map((exercise) => ({
      ...exercise,
      reps: DEFAULT_REPS,
      progression_id: null,
    })),
  };
}

export type SubstituteExerciseParams = {
  readonly block: Block;
  readonly sets: readonly WorkoutSet[];
  readonly index: number;
  readonly replacement: PickedExercise;
};

export type SubstituteExerciseResult = {
  readonly block: Block;
  readonly changedSets: readonly WorkoutSet[];
};

export function substituteExercise(params: SubstituteExerciseParams): SubstituteExerciseResult {
  const { block, sets, index, replacement } = params;
  const exercises = block.exercises.map((exercise, at) =>
    at === index ? { ...exercise, ...replacement } : exercise,
  );
  const changedSets = blockSets(block.id, sets)
    .filter((set) => set.completed_at === null)
    .map((set) =>
      mapEntries(set, (entry, at) => (at === index ? { ...replacement, reps: null } : entry)),
    );
  return { block: { ...block, exercises }, changedSets };
}

export type MoveItemParams<Item> = {
  readonly items: readonly Item[];
  readonly from: number;
  readonly to: number;
};

export function moveItem<Item>(params: MoveItemParams<Item>): Item[] {
  const { items, from, to } = params;
  if (!Object.hasOwn(items, to)) {
    return [...items];
  }
  return items.toSpliced(from, 1).toSpliced(to, 0, ...items.slice(from, from + 1));
}
