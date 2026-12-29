import type { Exercise } from "@sabi/core/models/exercise";
import type { Program } from "@sabi/core/models/program";
import { programs as programTable } from "@sabi/core/db/powersync/tables";
import { eq } from "drizzle-orm";

import { database, engine } from "./connection.ts";
import { LiveQuery } from "./live-query.ts";

export const programs = new LiveQuery(
  database.select().from(programTable).orderBy(programTable.created_at),
);

export async function createProgram(name: string): Promise<Program> {
  const program: Program = {
    id: crypto.randomUUID(),
    name,
    notes: null,
    sessions: [],
    created_at: new Date().toISOString(),
  };
  await database.insert(programTable).values(program);
  return program;
}

export async function changeProgram(
  id: string,
  change: (stored: Program) => Partial<Program>,
): Promise<void> {
  await database.transaction(async (transaction) => {
    const matching = eq(programTable.id, id);
    const [stored] = await transaction.select().from(programTable).where(matching);
    if (!stored) {
      throw new Error(`no program: ${id}`);
    }
    await transaction.update(programTable).set(change(stored)).where(matching);
  });
}

export async function saveProgram(
  program: Program,
  changedExercises: readonly Exercise[],
): Promise<void> {
  await engine.save({
    snapshot: { exercises: [...changedExercises], programs: [program] },
    existing: "replace",
  });
}

export async function removeProgram(id: string): Promise<void> {
  await database.delete(programTable).where(eq(programTable.id, id));
}
