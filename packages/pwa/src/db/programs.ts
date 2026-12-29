import type { Exercise } from "@sabi/core/models/exercise";
import type { Program } from "@sabi/core/models/program";

import { engine, rows } from "./connection.ts";
import { liveRows } from "./live-query.ts";

export const programs = liveRows({ table: "programs", orderBy: "created_at" });

export async function createProgram(name: string): Promise<Program> {
  const program: Program = {
    id: crypto.randomUUID(),
    name,
    notes: null,
    sessions: [],
    created_at: new Date().toISOString(),
  };
  await rows.insert({ table: "programs", rows: [program] });
  return program;
}

export async function changeProgram(
  id: string,
  change: (stored: Program) => Partial<Program>,
): Promise<void> {
  await engine.transaction(async (transaction) => {
    const matching = { table: "programs", where: { id } } as const;
    const [stored] = await transaction.find(matching);
    if (!stored) {
      throw new Error(`no program: ${id}`);
    }
    await transaction.update({ ...matching, changes: change(stored) });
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
  await rows.delete({ table: "programs", where: { id } });
}
