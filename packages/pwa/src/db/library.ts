import type { Exercise } from "@sabi/core/models/exercise";
import type { MuscleGroup } from "@sabi/core/models/muscle-group";
import type { Progression } from "@sabi/core/models/progression";

import type { Library } from "../training/program-names.ts";
import { engine, rows } from "./connection.ts";
import { liveRows } from "./live-query.ts";

const exerciseRows = liveRows({ table: "exercises", orderBy: "name" });
const progressionRows = liveRows({ table: "progressions", orderBy: "name" });
const muscleGroupRows = liveRows({ table: "muscle_groups", orderBy: "name" });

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
  await rows.insert({ table: "exercises", rows: [exercise] });
  return exercise;
}

export async function changeExercise(
  id: string,
  change: (stored: Exercise) => Partial<Exercise>,
): Promise<void> {
  await engine.transaction(async (transaction) => {
    const matching = { table: "exercises", where: { id } } as const;
    const [stored] = await transaction.find(matching);
    if (!stored) {
      throw new Error(`no exercise: ${id}`);
    }
    await transaction.update({ ...matching, changes: change(stored) });
  });
}

export async function saveProgression(progression: Progression): Promise<void> {
  await engine.save({ snapshot: { progressions: [progression] }, existing: "replace" });
}

export async function removeProgression(id: string): Promise<void> {
  await rows.delete({ table: "progressions", where: { id } });
}

export async function createMuscleGroup(name: string): Promise<void> {
  await rows.insert({
    table: "muscle_groups",
    rows: [{ id: crypto.randomUUID(), name, created_at: new Date().toISOString() }],
  });
}

export async function removeMuscleGroup(id: string): Promise<void> {
  await rows.delete({ table: "muscle_groups", where: { id } });
}
