/**
 * This module is the set of SQL queries that search the whole training history.
 * @module
 */
import { and, count, desc, eq, isNotNull, sql, type Column, type SQL } from "drizzle-orm";

import type { SetEntry } from "../../../models/workout-set.ts";
import type { ExerciseChoice, HistoryItem } from "./base.ts";
import type { Database } from "./rows.ts";
import { programs, sessions, sets } from "./tables.ts";

export async function findHistory(database: Database): Promise<HistoryItem[]> {
  return database
    .select({ session: sessions, setCount: count(sets.id) })
    .from(sessions)
    .leftJoin(sets, and(eq(sets.session_id, sessions.id), isNotNull(sets.completed_at)))
    .where(isNotNull(sessions.ended_at))
    .groupBy(sessions.id)
    .orderBy(desc(sessions.started_at));
}

export async function findLastEntries(
  database: Database,
  { exercise_id: exerciseId, variant_id: variantId }: ExerciseChoice,
): Promise<SetEntry[]> {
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
    return [];
  }
  const done = await database
    .select({ entries: sets.entries })
    .from(sets)
    .where(and(eq(sets.session_id, last.id), isNotNull(sets.completed_at)));
  return done
    .flatMap(({ entries }) => entries)
    .filter((entry) => entry.exercise_id === exerciseId && entry.variant_id === variantId);
}

export async function isVariantUsed(database: Database, variantId: string): Promise<boolean> {
  const mentions = (column: Column): SQL => sql`instr(${column}, ${variantId})`;
  const uses = await Promise.all([
    database.select({ id: programs.id }).from(programs).where(mentions(programs.sessions)).limit(1),
    database.select({ id: sessions.id }).from(sessions).where(mentions(sessions.blocks)).limit(1),
    database.select({ id: sets.id }).from(sets).where(mentions(sets.entries)).limit(1),
  ]);
  return uses.flat().length > 0;
}
