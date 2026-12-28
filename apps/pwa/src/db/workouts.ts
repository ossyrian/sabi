import {
  readAs,
  rows,
  type Block,
  type PlannedSession,
  type Prescription,
  type Program,
  type Session,
  type SetEntry,
  type WorkoutSet,
} from "@sabi/core";
import Type from "typebox";

import { createBlock, substituteExercise, type PickedExercise } from "../training/blocks.ts";
import type { IdGenerator } from "../training/id-generator.ts";
import { performanceKey, summarizePerformance, type Performance } from "../training/performance.ts";
import { addSet, blockSets, completeSet, createSets, mapEntries } from "../training/sets.ts";
import { startSession } from "../training/start-session.ts";
import { engine, live } from "./connection.ts";
import { library } from "./library.ts";
import { LiveQuery, watch } from "./live-query.ts";
import { change, changeWithin } from "./rows.ts";

type ExerciseChoice = Pick<Prescription, "exercise_id" | "variant_id">;

const LAST_PERFORMANCE_SQL = `
  with done as (
    select sets.session_id, entry.value->>'load' as load, entry.value->>'reps' as reps
    from sets, json_each(sets.entries) as entry
    where sets.completed_at is not null
      and entry.value->>'exercise_id' = ?
      and entry.value->>'variant_id' is ?
  )
  select load, reps from done where session_id = (
    select sessions.id from sessions
    where sessions.ended_at is not null and sessions.id in (select session_id from done)
    order by sessions.started_at desc limit 1
  )`;

const performedSchema = Type.Object({
  load: Type.Union([Type.Number(), Type.Null()]),
  reps: Type.Union([Type.Number(), Type.Null()]),
});

const COUNT_SETS_SQL = `(
  select count(*) from sets where sets.session_id = sessions.id and sets.completed_at is not null
)`;

export type HistoryItem = { readonly session: Session; readonly setCount: number };

export const activeSession = watch({
  table: "sessions",
  clauses: "where ended_at is null order by started_at limit 1",
});

export const history = new LiveQuery<HistoryItem>({
  sql: `select *, ${COUNT_SETS_SQL} as set_count from sessions
        where ended_at is not null order by started_at desc`,
  read: (row) => ({ session: rows.decode("sessions", row), setCount: Number(row["set_count"]) }),
});

export function liveSession(id: string): LiveQuery<Session> {
  return watch({ table: "sessions", clauses: "where id = ?", parameters: [id] });
}

export function liveSets(sessionId: string): LiveQuery<WorkoutSet> {
  return watch({
    table: "sets",
    clauses: "where session_id = ? order by position",
    parameters: [sessionId],
  });
}

const newId: IdGenerator = () => crypto.randomUUID();

async function lastPerformance(choice: ExerciseChoice): Promise<Performance | null> {
  const entries = await live.select({
    sql: LAST_PERFORMANCE_SQL,
    parameters: [choice.exercise_id, choice.variant_id],
  });
  return summarizePerformance(entries.map((entry) => readAs(performedSchema, entry)));
}

export async function startWorkout(program: Program, planned: PlannedSession): Promise<void> {
  const performances = new Map<string, Performance>();
  for (const exercise of planned.blocks.flatMap((block) => block.exercises)) {
    const performance = await lastPerformance(exercise);
    const key = performanceKey(exercise.exercise_id, exercise.variant_id);
    if (performance) performances.set(key, performance);
  }
  await engine.transaction(async (transaction) => {
    const active = await transaction.read({ table: "sessions", where: { ended_at: null } });
    if (active.length > 0) throw new Error("a session is already in progress");
    const { session, sets } = startSession({
      program,
      planned,
      performances,
      progressions: library.progressions,
      newId,
      startedAt: new Date().toISOString(),
    });
    await transaction.write({ table: "sessions", rows: [session], existing: "replace" });
    await transaction.write({ table: "sets", rows: sets, existing: "replace" });
  });
}

export type EnterValueParams = {
  readonly setId: string;
  readonly index: number;
  readonly value: Partial<Pick<SetEntry, "load" | "reps">>;
};

export async function enterValue(params: EnterValueParams): Promise<void> {
  const { setId, index, value } = params;
  await engine.transaction(async (transaction) => {
    const enter = (set: WorkoutSet): WorkoutSet =>
      mapEntries(set, (entry, at) => (at === index ? { ...entry, ...value } : entry));
    const changed = await changeWithin(transaction, { table: "sets", id: setId, change: enter });
    if (value.load === undefined || changed.completed_at !== null) return;
    const later = blockSets(
      changed.block_id,
      await transaction.read({ table: "sets", where: { session_id: changed.session_id } }),
    ).filter((set) => set.position > changed.position && set.completed_at === null);
    await transaction.write({ table: "sets", rows: later.map(enter), existing: "replace" });
  });
}

export async function logSet(setId: string, block: Block): Promise<void> {
  await change({
    table: "sets",
    id: setId,
    change: (set) => completeSet({ set, block, completedAt: new Date().toISOString() }),
  });
}

export async function reopenSet(setId: string): Promise<void> {
  await change({
    table: "sets",
    id: setId,
    change: (set) => ({ ...set, completed_at: null }),
  });
}

export async function appendSet(session: Session, block: Block): Promise<void> {
  await engine.transaction(async (transaction) => {
    const sets = await transaction.read({ table: "sets", where: { session_id: session.id } });
    const added = addSet({ session, block, sets, newId });
    await transaction.write({ table: "sets", rows: [added], existing: "replace" });
  });
}

export async function reorderBlocks(
  sessionId: string,
  reorder: (blocks: readonly Block[]) => Block[],
): Promise<void> {
  await change({
    table: "sessions",
    id: sessionId,
    change: (session) => ({ ...session, blocks: reorder(session.blocks) }),
  });
}

export async function appendBlock(
  sessionId: string,
  choices: readonly ExerciseChoice[],
): Promise<Block> {
  const picked: PickedExercise[] = [];
  for (const choice of choices) {
    const performance = await lastPerformance(choice);
    picked.push({ ...choice, load: performance?.load ?? null });
  }
  return engine.transaction(async (transaction) => {
    const block = createBlock(picked, newId);
    await changeWithin(transaction, {
      table: "sessions",
      id: sessionId,
      change: (session) => ({ ...session, blocks: [...session.blocks, block] }),
    });
    const sets = createSets({ sessionId, block, newId });
    await transaction.write({ table: "sets", rows: sets, existing: "replace" });
    return block;
  });
}

export async function removeBlock(sessionId: string, blockId: string): Promise<void> {
  await engine.transaction(async (transaction) => {
    await transaction.delete({
      table: "sets",
      where: { session_id: sessionId, block_id: blockId },
    });
    await changeWithin(transaction, {
      table: "sessions",
      id: sessionId,
      change: (session) => ({
        ...session,
        blocks: session.blocks.filter((block) => block.id !== blockId),
      }),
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
  const performance = await lastPerformance(choice);
  await engine.transaction(async (transaction) => {
    const result = substituteExercise({
      block,
      sets: await transaction.read({ table: "sets", where: { session_id: sessionId } }),
      index,
      replacement: { ...choice, load: performance?.load ?? null },
    });
    await transaction.write({ table: "sets", rows: result.changedSets, existing: "replace" });
    await changeWithin(transaction, {
      table: "sessions",
      id: sessionId,
      change: (session) => ({
        ...session,
        blocks: session.blocks.map((item) => (item.id === block.id ? result.block : item)),
      }),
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
    await changeWithin(transaction, {
      table: "sessions",
      id: sessionId,
      change: (session) => ({ ...session, ended_at: new Date().toISOString() }),
    });
  });
}
