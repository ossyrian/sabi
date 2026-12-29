import type { Exercise } from "@sabi/core/types/exercise";
import type { MuscleGroup } from "@sabi/core/types/muscle-group";
import type { Progression } from "@sabi/core/types/progression";
import { saveRows } from "@sabi/core/powersync";
import {
  exercises,
  muscleGroups,
  programs,
  progressions,
  sessions,
  sets,
} from "@sabi/core/powersync/tables";
import { eq, sql, type Column, type SQL } from "drizzle-orm";

import type { Library } from "../training/program-names.ts";
import { database } from "./connection.ts";
import { LiveQuery } from "./live-query.ts";

function byName({ name }: { readonly name: Column }): SQL {
  return sql`${name} collate nocase`;
}

const exerciseRows = new LiveQuery(database.select().from(exercises).orderBy(byName(exercises)));
const progressionRows = new LiveQuery(
  database.select().from(progressions).orderBy(byName(progressions)),
);
const muscleGroupRows = new LiveQuery(
  database.select().from(muscleGroups).orderBy(byName(muscleGroups)),
);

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
  await database.insert(exercises).values(exercise);
  return exercise;
}

export async function changeExercise(
  id: string,
  change: (stored: Exercise) => Partial<Exercise>,
): Promise<void> {
  await database.transaction(async (transaction) => {
    const matching = eq(exercises.id, id);
    const [stored] = await transaction.select().from(exercises).where(matching);
    if (!stored) {
      throw new Error(`no exercise: ${id}`);
    }
    await transaction.update(exercises).set(change(stored)).where(matching);
  });
}

export async function isVariantUsed(variantId: string): Promise<boolean> {
  const mentions = (column: Column): SQL => sql`instr(${column}, ${variantId})`;
  const uses = await Promise.all([
    database.select({ id: programs.id }).from(programs).where(mentions(programs.sessions)).limit(1),
    database.select({ id: sessions.id }).from(sessions).where(mentions(sessions.blocks)).limit(1),
    database.select({ id: sets.id }).from(sets).where(mentions(sets.entries)).limit(1),
  ]);
  return uses.flat().length > 0;
}

export async function saveProgression(progression: Progression): Promise<void> {
  await database.transaction(async (transaction) =>
    saveRows(transaction, { table: progressions, rows: [progression], existing: "replace" }),
  );
}

export async function removeProgression(id: string): Promise<void> {
  await database.delete(progressions).where(eq(progressions.id, id));
}

export async function createMuscleGroup(name: string): Promise<void> {
  await database
    .insert(muscleGroups)
    .values({ id: crypto.randomUUID(), name, created_at: new Date().toISOString() });
}

export async function removeMuscleGroup(id: string): Promise<void> {
  await database.delete(muscleGroups).where(eq(muscleGroups.id, id));
}
