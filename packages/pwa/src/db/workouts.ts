import type { ExerciseChoice, LocalRows } from "@sabi/core/db/powersync/base";
import type { Block, PlannedSession, Prescription, Program } from "@sabi/core/models/program";
import type { Session } from "@sabi/core/models/session";
import type { SetEntry, WorkoutSet } from "@sabi/core/models/workout-set";

import { createBlock, substituteExercise } from "../training/blocks.ts";
import { performanceKey, summarizePerformance, type Performance } from "../training/performance.ts";
import { addSet, blockSets, completeSet, createSets, mapEntries } from "../training/sets.ts";
import { startSession } from "../training/start-session.ts";
import { engine, rows } from "./connection.ts";
import { library } from "./library.ts";
import { LiveQuery, liveRows } from "./live-query.ts";

export const activeSession = liveRows({
  table: "sessions",
  where: { ended_at: null },
  orderBy: "started_at",
});

export const history = new LiveQuery({
  tables: ["sessions", "sets"],
  read: async (local) => local.findHistory(),
});

export function liveSession(id: string): LiveQuery<Session> {
  return liveRows({ table: "sessions", where: { id } });
}

export function liveSets(sessionId: string): LiveQuery<WorkoutSet> {
  return liveRows({ table: "sets", where: { session_id: sessionId }, orderBy: "position" });
}

const newId: () => string = () => crypto.randomUUID();

type ChangeSetParams = {
  readonly id: string;
  readonly change: (stored: WorkoutSet) => WorkoutSet;
};

async function changeSet(
  transaction: LocalRows,
  { id, change }: ChangeSetParams,
): Promise<WorkoutSet> {
  const [stored] = await transaction.find({ table: "sets", where: { id } });
  if (!stored) {
    throw new Error(`no set: ${id}`);
  }
  const changed = change(stored);
  await transaction.update({ table: "sets", where: { id }, changes: changed });
  return changed;
}

type ChangeBlocksParams = {
  readonly sessionId: string;
  readonly change: (blocks: readonly Block[]) => Block[];
};

async function changeBlocks(
  transaction: LocalRows,
  { sessionId, change }: ChangeBlocksParams,
): Promise<void> {
  const matching = { table: "sessions", where: { id: sessionId } } as const;
  const [stored] = await transaction.find(matching);
  if (!stored) {
    throw new Error(`no session: ${sessionId}`);
  }
  await transaction.update({ ...matching, changes: { blocks: change(stored.blocks) } });
}

async function lastPerformance(choice: ExerciseChoice): Promise<Performance | null> {
  return summarizePerformance(await rows.findLastEntries(choice));
}

async function lastLoad(choice: ExerciseChoice): Promise<number | null> {
  const performance = await lastPerformance(choice);
  return performance ? performance.load : null;
}

async function lastPerformances(
  exercises: readonly Prescription[],
): Promise<Map<string, Performance>> {
  const performed = await Promise.all(
    exercises.map(async (exercise) => {
      const key = performanceKey(exercise.exercise_id, exercise.variant_id);
      return [key, await lastPerformance(exercise)] as const;
    }),
  );
  return new Map(
    performed.flatMap(([key, performance]) => (performance ? [[key, performance] as const] : [])),
  );
}

async function requireNoActiveSession(transaction: LocalRows): Promise<void> {
  const active = await transaction.find({ table: "sessions", where: { ended_at: null } });
  if (active.length > 0) {
    throw new Error("a session is already in progress");
  }
}

export async function startWorkout(program: Program, planned: PlannedSession): Promise<void> {
  const performances = await lastPerformances(planned.blocks.flatMap((block) => block.exercises));
  await engine.transaction(async (transaction) => {
    await requireNoActiveSession(transaction);
    const started = startSession({
      program,
      planned,
      performances,
      progressions: library.progressions,
      newId,
      startedAt: new Date().toISOString(),
    });
    await transaction.insert({ table: "sessions", rows: [started.session] });
    await transaction.insert({ table: "sets", rows: started.sets });
  });
}

export type EnterValueParams = {
  readonly setId: string;
  readonly index: number;
  readonly value: Partial<Pick<SetEntry, "load" | "reps">>;
};

type ChangeSetsParams = {
  readonly changed: readonly WorkoutSet[];
  readonly change: (stored: WorkoutSet) => WorkoutSet;
};

async function changeSets(
  transaction: LocalRows,
  { changed, change }: ChangeSetsParams,
): Promise<void> {
  for (const { id } of changed) {
    await changeSet(transaction, { id, change });
  }
}

async function readLaterSets(transaction: LocalRows, set: WorkoutSet): Promise<WorkoutSet[]> {
  const stored = await transaction.find({ table: "sets", where: { session_id: set.session_id } });
  return blockSets(set.block_id, stored).filter(
    (other) => other.position > set.position && other.completed_at === null,
  );
}

function isPlannedLoad(value: EnterValueParams["value"], set: WorkoutSet): boolean {
  return value.load !== undefined && set.completed_at === null;
}

export async function enterValue(params: EnterValueParams): Promise<void> {
  const { setId, index, value } = params;
  await engine.transaction(async (transaction) => {
    const enter = (set: WorkoutSet): WorkoutSet =>
      mapEntries(set, (entry, at) => (at === index ? { ...entry, ...value } : entry));
    const entered = await changeSet(transaction, { id: setId, change: enter });
    if (isPlannedLoad(value, entered)) {
      const later = await readLaterSets(transaction, entered);
      await changeSets(transaction, { changed: later, change: enter });
    }
  });
}

export async function logSet(setId: string, block: Block): Promise<void> {
  const completedAt = new Date().toISOString();
  await engine.transaction(async (transaction) =>
    changeSet(transaction, {
      id: setId,
      change: (set) => completeSet({ set, block, completedAt }),
    }),
  );
}

export async function reopenSet(setId: string): Promise<void> {
  await rows.update({ table: "sets", where: { id: setId }, changes: { completed_at: null } });
}

export async function appendSet(sessionId: string, block: Block): Promise<void> {
  await engine.transaction(async (transaction) => {
    const stored = await transaction.find({ table: "sets", where: { session_id: sessionId } });
    await transaction.insert({
      table: "sets",
      rows: [addSet({ sessionId, block, sets: stored, newId })],
    });
  });
}

export async function reorderBlocks(
  sessionId: string,
  reorder: (blocks: readonly Block[]) => Block[],
): Promise<void> {
  await engine.transaction(async (transaction) =>
    changeBlocks(transaction, { sessionId, change: reorder }),
  );
}

export async function appendBlock(
  sessionId: string,
  choices: readonly ExerciseChoice[],
): Promise<Block> {
  const picked = await Promise.all(
    choices.map(async (choice) => ({ ...choice, load: await lastLoad(choice) })),
  );
  return engine.transaction(async (transaction) => {
    const block = createBlock(picked, newId);
    await changeBlocks(transaction, { sessionId, change: (blocks) => [...blocks, block] });
    await transaction.insert({ table: "sets", rows: createSets({ sessionId, block, newId }) });
    return block;
  });
}

export async function removeBlock(sessionId: string, blockId: string): Promise<void> {
  await engine.transaction(async (transaction) => {
    await transaction.delete({
      table: "sets",
      where: { session_id: sessionId, block_id: blockId },
    });
    await changeBlocks(transaction, {
      sessionId,
      change: (blocks) => blocks.filter((block) => block.id !== blockId),
    });
  });
}

export type SubstituteParams = {
  readonly sessionId: string;
  readonly block: Block;
  readonly index: number;
  readonly choice: ExerciseChoice;
};

export async function substitute(params: SubstituteParams): Promise<void> {
  const { sessionId, block, index, choice } = params;
  const load = await lastLoad(choice);
  await engine.transaction(async (transaction) => {
    const result = substituteExercise({
      block,
      sets: await transaction.find({ table: "sets", where: { session_id: sessionId } }),
      index,
      replacement: { ...choice, load },
    });
    for (const set of result.changedSets) {
      await changeSet(transaction, { id: set.id, change: () => set });
    }
    await changeBlocks(transaction, {
      sessionId,
      change: (blocks) => blocks.map((item) => (item.id === block.id ? result.block : item)),
    });
  });
}

export async function discardWorkout(sessionId: string): Promise<void> {
  await engine.transaction(async (transaction) => {
    await transaction.delete({ table: "sets", where: { session_id: sessionId } });
    await transaction.delete({ table: "sessions", where: { id: sessionId } });
  });
}

export async function endWorkout(sessionId: string): Promise<void> {
  await engine.transaction(async (transaction) => {
    await transaction.delete({
      table: "sets",
      where: { session_id: sessionId, completed_at: null },
    });
    await transaction.update({
      table: "sessions",
      where: { id: sessionId },
      changes: { ended_at: new Date().toISOString() },
    });
  });
}
