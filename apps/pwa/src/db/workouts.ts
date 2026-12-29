import type { Block, PlannedSession, Prescription, Program } from "@sabi/core/types/program";
import type { Session } from "@sabi/core/types/session";
import { workoutSetSchema, type SetEntry, type WorkoutSet } from "@sabi/core/types/workout-set";
import type { Transaction } from "@sabi/core/powersync";
import { sessions, sets } from "@sabi/core/powersync/tables";
import { and, count, desc, eq, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import Type from "typebox";
import { Value } from "typebox/value";

import { createBlock, substituteExercise } from "../training/blocks.ts";
import type { IdGenerator } from "../training/id-generator.ts";
import { performanceKey, summarizePerformance, type Performance } from "../training/performance.ts";
import { addSet, blockSets, completeSet, createSets, mapEntries } from "../training/sets.ts";
import { startSession } from "../training/start-session.ts";
import { database } from "./connection.ts";
import { library } from "./library.ts";
import { LiveQuery } from "./live-query.ts";

type ExerciseChoice = Pick<Prescription, "exercise_id" | "variant_id">;

const workoutSets = Type.Array(workoutSetSchema);

export type HistoryItem = { readonly session: Session; readonly setCount: number };

export const activeSession = new LiveQuery(
  database
    .select()
    .from(sessions)
    .where(isNull(sessions.ended_at))
    .orderBy(sessions.started_at)
    .limit(1),
);

export const history = new LiveQuery<HistoryItem>(
  database
    .select({ session: sessions, setCount: count(sets.id) })
    .from(sessions)
    .leftJoin(sets, and(eq(sets.session_id, sessions.id), isNotNull(sets.completed_at)))
    .where(isNotNull(sessions.ended_at))
    .groupBy(sessions.id)
    .orderBy(desc(sessions.started_at)),
);

export function liveSession(id: string): LiveQuery<Session> {
  return new LiveQuery(database.select().from(sessions).where(eq(sessions.id, id)));
}

export function liveSets(sessionId: string): LiveQuery<WorkoutSet> {
  const query = database
    .select()
    .from(sets)
    .where(eq(sets.session_id, sessionId))
    .orderBy(sets.position);
  return new LiveQuery({
    toSQL: () => query.toSQL(),
    execute: async () => Value.Parse(workoutSets, await query),
  });
}

const newId: IdGenerator = () => crypto.randomUUID();

async function readSets(transaction: Transaction, condition: SQL): Promise<WorkoutSet[]> {
  return Value.Parse(workoutSets, await transaction.select().from(sets).where(condition));
}

type ChangeSetParams = {
  readonly id: string;
  readonly change: (stored: WorkoutSet) => WorkoutSet;
};

async function changeSet(
  transaction: Transaction,
  { id, change }: ChangeSetParams,
): Promise<WorkoutSet> {
  const [stored] = await readSets(transaction, eq(sets.id, id));
  if (!stored) {
    throw new Error(`no set: ${id}`);
  }
  const changed = change(stored);
  await transaction.update(sets).set(changed).where(eq(sets.id, id));
  return changed;
}

type ChangeBlocksParams = {
  readonly sessionId: string;
  readonly change: (blocks: readonly Block[]) => Block[];
};

async function changeBlocks(
  transaction: Transaction,
  { sessionId, change }: ChangeBlocksParams,
): Promise<void> {
  const matching = eq(sessions.id, sessionId);
  const [stored] = await transaction.select().from(sessions).where(matching);
  if (!stored) {
    throw new Error(`no session: ${sessionId}`);
  }
  await transaction
    .update(sessions)
    .set({ blocks: change(stored.blocks) })
    .where(matching);
}

async function lastPerformance(choice: ExerciseChoice): Promise<Performance | null> {
  const { exercise_id: exerciseId, variant_id: variantId } = choice;
  const [last] = await database
    .select({ id: sessions.id })
    .from(sessions)
    .innerJoin(sets, eq(sets.session_id, sessions.id))
    .where(
      and(
        isNotNull(sessions.ended_at),
        isNotNull(sets.completed_at),
        sql`exists (
          select 1 from json_each(${sets.entries}) as entry
          where entry.value->>'exercise_id' = ${exerciseId}
            and entry.value->>'variant_id' is ${variantId}
        )`,
      ),
    )
    .orderBy(desc(sessions.started_at))
    .limit(1);
  if (!last) {
    return null;
  }
  const done = await database
    .select({ entries: sets.entries })
    .from(sets)
    .where(and(eq(sets.session_id, last.id), isNotNull(sets.completed_at)));
  return summarizePerformance(
    done
      .flatMap(({ entries }) => entries)
      .filter((entry) => entry.exercise_id === exerciseId && entry.variant_id === variantId),
  );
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

async function requireNoActiveSession(transaction: Transaction): Promise<void> {
  const active = await transaction.select().from(sessions).where(isNull(sessions.ended_at));
  if (active.length > 0) {
    throw new Error("a session is already in progress");
  }
}

async function insertSets(transaction: Transaction, added: readonly WorkoutSet[]): Promise<void> {
  if (added.length > 0) {
    await transaction.insert(sets).values([...added]);
  }
}

export async function startWorkout(program: Program, planned: PlannedSession): Promise<void> {
  const performances = await lastPerformances(planned.blocks.flatMap((block) => block.exercises));
  await database.transaction(async (transaction) => {
    await requireNoActiveSession(transaction);
    const started = startSession({
      program,
      planned,
      performances,
      progressions: library.progressions,
      newId,
      startedAt: new Date().toISOString(),
    });
    await transaction.insert(sessions).values(started.session);
    await insertSets(transaction, started.sets);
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
  transaction: Transaction,
  { changed, change }: ChangeSetsParams,
): Promise<void> {
  for (const { id } of changed) {
    await changeSet(transaction, { id, change });
  }
}

async function readLaterSets(transaction: Transaction, set: WorkoutSet): Promise<WorkoutSet[]> {
  const stored = await readSets(transaction, eq(sets.session_id, set.session_id));
  return blockSets(set.block_id, stored).filter(
    (other) => other.position > set.position && other.completed_at === null,
  );
}

function isPlannedLoad(value: EnterValueParams["value"], set: WorkoutSet): boolean {
  return value.load !== undefined && set.completed_at === null;
}

export async function enterValue(params: EnterValueParams): Promise<void> {
  const { setId, index, value } = params;
  await database.transaction(async (transaction) => {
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
  await database.transaction(async (transaction) =>
    changeSet(transaction, {
      id: setId,
      change: (set) => completeSet({ set, block, completedAt }),
    }),
  );
}

export async function reopenSet(setId: string): Promise<void> {
  await database.update(sets).set({ completed_at: null }).where(eq(sets.id, setId));
}

export async function appendSet(sessionId: string, block: Block): Promise<void> {
  await database.transaction(async (transaction) => {
    const stored = await readSets(transaction, eq(sets.session_id, sessionId));
    await transaction.insert(sets).values(addSet({ sessionId, block, sets: stored, newId }));
  });
}

export async function reorderBlocks(
  sessionId: string,
  reorder: (blocks: readonly Block[]) => Block[],
): Promise<void> {
  await database.transaction(async (transaction) =>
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
  return database.transaction(async (transaction) => {
    const block = createBlock(picked, newId);
    await changeBlocks(transaction, { sessionId, change: (blocks) => [...blocks, block] });
    await transaction.insert(sets).values(createSets({ sessionId, block, newId }));
    return block;
  });
}

export async function removeBlock(sessionId: string, blockId: string): Promise<void> {
  await database.transaction(async (transaction) => {
    await transaction
      .delete(sets)
      .where(and(eq(sets.session_id, sessionId), eq(sets.block_id, blockId)));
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
  await database.transaction(async (transaction) => {
    const result = substituteExercise({
      block,
      sets: await readSets(transaction, eq(sets.session_id, sessionId)),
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
  await database.transaction(async (transaction) => {
    await transaction.delete(sets).where(eq(sets.session_id, sessionId));
    await transaction.delete(sessions).where(eq(sessions.id, sessionId));
  });
}

export async function endWorkout(sessionId: string): Promise<void> {
  await database.transaction(async (transaction) => {
    await transaction
      .delete(sets)
      .where(and(eq(sets.session_id, sessionId), isNull(sets.completed_at)));
    await transaction
      .update(sessions)
      .set({ ended_at: new Date().toISOString() })
      .where(eq(sessions.id, sessionId));
  });
}
