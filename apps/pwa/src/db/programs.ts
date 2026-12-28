import type { Exercise, Program } from "@sabi/core";

import { engine } from "./connection.ts";
import { watch } from "./live-query.ts";
import { add } from "./rows.ts";

export const programs = watch({ table: "programs", clauses: "order by created_at" });

export async function createProgram(name: string): Promise<Program> {
  const program: Program = {
    id: crypto.randomUUID(),
    name,
    notes: null,
    sessions: [],
    created_at: new Date().toISOString(),
  };
  await add("programs", program);
  return program;
}

export async function saveProgram(
  program: Program,
  changedExercises: readonly Exercise[],
): Promise<void> {
  await engine.transaction(async (transaction) => {
    await transaction.write({
      table: "exercises",
      rows: changedExercises,
      existing: "replace",
    });
    await transaction.write({ table: "programs", rows: [program], existing: "replace" });
  });
}
