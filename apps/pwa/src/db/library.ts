import type { Exercise, MuscleGroup, Progression } from "@sabi/core";

import type { Library } from "../training/program-names.ts";
import { live } from "./connection.ts";
import { watch } from "./live-query.ts";
import { add } from "./rows.ts";

const exerciseRows = watch({ table: "exercises", clauses: "order by name collate nocase" });
const progressionRows = watch({
  table: "progressions",
  clauses: "order by name collate nocase",
});
const muscleGroupRows = watch({
  table: "muscle_groups",
  clauses: "order by name collate nocase",
});

export const library = {
  get isLoaded(): boolean {
    return [exerciseRows, progressionRows, muscleGroupRows].every((query) => query.items !== null);
  },
  get exercises(): readonly Exercise[] {
    return exerciseRows.items ?? [];
  },
  get activeExercises(): readonly Exercise[] {
    return library.exercises.filter((exercise) => exercise.archived_at === null);
  },
  get progressions(): readonly Progression[] {
    return progressionRows.items ?? [];
  },
  get customMuscleGroups(): readonly MuscleGroup[] {
    return muscleGroupRows.items ?? [];
  },
  get names(): Library {
    return { exercises: library.exercises, progressions: library.progressions };
  },
};

export function findExercise(id: string): Exercise | null {
  return library.exercises.find((exercise) => exercise.id === id) ?? null;
}

export async function createExercise(name: string): Promise<Exercise> {
  const exercise: Exercise = {
    id: crypto.randomUUID(),
    name,
    notes: null,
    variants: [],
    muscle_groups: [],
    created_at: new Date().toISOString(),
    archived_at: null,
  };
  await add("exercises", exercise);
  return exercise;
}

export async function isVariantUsed(variantId: string): Promise<boolean> {
  const [usage] = await live.select({
    sql: `select exists (select 1 from programs where instr(sessions, ?1))
         or exists (select 1 from sessions where instr(blocks, ?1))
         or exists (select 1 from sets where instr(entries, ?1)) as used`,
    parameters: [variantId],
  });
  return usage?.["used"] === 1;
}
