import type { Block, Prescription } from "@sabi/core/models/program";
import type { SetEntry, WorkoutSet } from "@sabi/core/models/workout-set";

type EntriesByType =
  | { readonly type: "single"; readonly entries: [SetEntry] }
  | { readonly type: "multi"; readonly entries: [SetEntry, SetEntry, ...SetEntry[]] };

function groupEntries(first: SetEntry, others: readonly SetEntry[]): EntriesByType {
  const [second, ...rest] = others;
  return second
    ? { type: "multi", entries: [first, second, ...rest] }
    : { type: "single", entries: [first] };
}

function toEntries(entries: readonly SetEntry[]): EntriesByType {
  const [first, ...others] = entries;
  if (!first) {
    throw new Error("a set needs at least one exercise");
  }
  return groupEntries(first, others);
}

type BuildSetParams = {
  readonly id: string;
  readonly sessionId: string;
  readonly block: Block;
  readonly position: number;
};

function buildSet(params: BuildSetParams): WorkoutSet {
  const { id, sessionId, block, position } = params;
  const entries = block.exercises.map((exercise) => ({
    exercise_id: exercise.exercise_id,
    variant_id: exercise.variant_id,
    load: exercise.load,
    reps: null,
  }));
  return {
    id,
    session_id: sessionId,
    block_id: block.id,
    position,
    completed_at: null,
    ...toEntries(entries),
  };
}

export type CreateSetsParams = {
  readonly sessionId: string;
  readonly block: Block;
  readonly newId: () => string;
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
  readonly sessionId: string;
  readonly block: Block;
  readonly sets: readonly WorkoutSet[];
  readonly newId: () => string;
};

function repeatLoad(exercise: Prescription, previous: readonly SetEntry[]): Prescription {
  const entry = previous.find(
    (item) => item.exercise_id === exercise.exercise_id && item.variant_id === exercise.variant_id,
  );
  return entry ? { ...exercise, load: entry.load } : exercise;
}

export function addSet(params: AddSetParams): WorkoutSet {
  const { sessionId, block, sets, newId } = params;
  const previous = blockSets(block.id, sets).slice(-1);
  const entries = previous.flatMap((set): SetEntry[] => [...set.entries]);
  const [position = 0] = previous.map((set) => set.position + 1);
  return buildSet({
    id: newId(),
    sessionId,
    block: {
      ...block,
      exercises: block.exercises.map((exercise) => repeatLoad(exercise, entries)),
    },
    position,
  });
}

export function mapEntries(
  set: WorkoutSet,
  change: (entry: SetEntry, index: number) => SetEntry,
): WorkoutSet {
  return { ...set, ...toEntries(set.entries.map(change)) };
}

export type CompleteSetParams = {
  readonly set: WorkoutSet;
  readonly block: Block;
  readonly completedAt: string;
};

function targetReps(block: Block, index: number): number {
  const exercise = block.exercises[index];
  return exercise ? exercise.reps.max : 0;
}

export function completeSet(params: CompleteSetParams): WorkoutSet {
  const { set, block, completedAt } = params;
  const filled = mapEntries(set, (entry, index) => ({
    ...entry,
    reps: entry.reps ?? targetReps(block, index),
  }));
  return { ...filled, completed_at: completedAt };
}

export function loggedSets(sets: readonly WorkoutSet[]): WorkoutSet[] {
  return sets.filter((set) => set.completed_at !== null);
}
