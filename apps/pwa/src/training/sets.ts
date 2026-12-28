import type { Block, Session, SetEntry, WorkoutSet } from "@sabi/core";

import type { IdGenerator } from "./id-generator.ts";

type EntriesByType = Pick<WorkoutSet, "type" | "entries">;

function toEntries(entries: readonly SetEntry[]): EntriesByType {
  const [first, second, ...rest] = entries;
  if (!first) throw new Error("a set needs at least one exercise");
  if (!second) return { type: "single", entries: [first] };
  return { type: "multi", entries: [first, second, ...rest] };
}

type BuildSetParams = {
  readonly id: string;
  readonly sessionId: string;
  readonly block: Block;
  readonly position: number;
};

function buildSet(params: BuildSetParams): WorkoutSet {
  const { id, sessionId, block, position } = params;
  const entries = block.exercises.map(({ exercise_id, variant_id, load }) => ({
    exercise_id,
    variant_id,
    load,
    reps: null,
  }));
  return {
    id,
    session_id: sessionId,
    block_id: block.id,
    position,
    completed_at: null,
    ...toEntries(entries),
  } as WorkoutSet;
}

export type CreateSetsParams = {
  readonly sessionId: string;
  readonly block: Block;
  readonly newId: IdGenerator;
};

export function createSets(params: CreateSetsParams): WorkoutSet[] {
  const { sessionId, block, newId } = params;
  return Array.from({ length: block.sets }, (_, position) =>
    buildSet({ id: newId(), sessionId, block, position }),
  );
}

export function blockSets(blockId: string, sets: readonly WorkoutSet[]): WorkoutSet[] {
  return sets
    .filter((set) => set.block_id === blockId)
    .toSorted((left, right) => left.position - right.position);
}

export type AddSetParams = {
  readonly session: Session;
  readonly block: Block;
  readonly sets: readonly WorkoutSet[];
  readonly newId: IdGenerator;
};

export function addSet(params: AddSetParams): WorkoutSet {
  const { session, block, sets, newId } = params;
  const previous = blockSets(block.id, sets).at(-1);
  const exercises = block.exercises.map((exercise) => {
    const entry = previous?.entries.find(({ exercise_id, variant_id }) => {
      return exercise_id === exercise.exercise_id && variant_id === exercise.variant_id;
    });
    return entry ? { ...exercise, load: entry.load } : exercise;
  });
  return buildSet({
    id: newId(),
    sessionId: session.id,
    block: { ...block, exercises },
    position: previous ? previous.position + 1 : 0,
  });
}

export function mapEntries(
  set: WorkoutSet,
  change: (entry: SetEntry, index: number) => SetEntry,
): WorkoutSet {
  return { ...set, ...toEntries(set.entries.map(change)) } as WorkoutSet;
}

export type CompleteSetParams = {
  readonly set: WorkoutSet;
  readonly block: Block;
  readonly completedAt: string;
};

export function completeSet(params: CompleteSetParams): WorkoutSet {
  const { set, block, completedAt } = params;
  const filled = mapEntries(set, (entry, index) => ({
    ...entry,
    reps: entry.reps ?? block.exercises[index]?.reps.max ?? 0,
  }));
  return { ...filled, completed_at: completedAt };
}

export function loggedSets(sets: readonly WorkoutSet[]): WorkoutSet[] {
  return sets.filter((set) => set.completed_at !== null);
}
