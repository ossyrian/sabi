import type { Prescription, Progression, SetEntry } from "@sabi/core";

import { compileProgression } from "./progression.ts";

export type Performance = { readonly load: number; readonly reps: number };

export function performanceKey(exerciseId: string, variantId: string | null): string {
  return `${exerciseId}/${variantId ?? ""}`;
}

export function summarizePerformance(
  entries: readonly Pick<SetEntry, "load" | "reps">[],
): Performance | null {
  if (entries.length === 0) return null;
  const heaviest = Math.max(...entries.map((entry) => entry.load ?? 0));
  const reps = entries
    .filter((entry) => (entry.load ?? 0) === heaviest)
    .map((entry) => entry.reps ?? 0);
  return { load: heaviest, reps: Math.min(...reps) };
}

export type SuggestLoadParams = {
  readonly prescription: Prescription;
  readonly performance: Performance | null;
  readonly progressions: readonly Progression[];
};

export function suggestLoad(params: SuggestLoadParams): number | null {
  const { prescription, performance, progressions } = params;
  if (!performance || (prescription.load === null && performance.load === 0)) {
    return prescription.load;
  }
  const progression = progressions.find(({ id }) => id === prescription.progression_id);
  if (!progression) return performance.load;
  const compiled = compileProgression(progression.expression);
  if (!compiled.ok) return performance.load;
  const { min, max } = prescription.reps;
  return compiled.nextLoad({ ...performance, reps_min: min, reps_max: max }) ?? performance.load;
}
