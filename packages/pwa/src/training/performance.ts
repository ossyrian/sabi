import type { Prescription } from "@sabi/core/models/program";
import type { Progression } from "@sabi/core/models/progression";
import type { SetEntry } from "@sabi/core/models/workout-set";

import { compileProgression, type LoadCalculator } from "./progression.ts";

export type Performance = { readonly load: number; readonly reps: number };

export function performanceKey(exerciseId: string, variantId: string | null): string {
  return `${exerciseId}/${variantId ?? ""}`;
}

export function summarizePerformance(
  entries: readonly Pick<SetEntry, "load" | "reps">[],
): Performance | null {
  if (entries.length === 0) {
    return null;
  }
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

function findCalculators(params: SuggestLoadParams): LoadCalculator[] {
  const { prescription, progressions } = params;
  return progressions
    .filter(({ id }) => id === prescription.progression_id)
    .map(({ expression }) => compileProgression(expression))
    .flatMap((compiled) => (compiled.ok ? [compiled.nextLoad] : []));
}

type AdvanceLoadParams = SuggestLoadParams & { readonly performance: Performance };

function advanceLoad(params: AdvanceLoadParams): number {
  const { prescription, performance } = params;
  const { min, max } = prescription.reps;
  const [load] = findCalculators(params).map((nextLoad) =>
    nextLoad({ ...performance, reps_min: min, reps_max: max }),
  );
  return load ?? performance.load;
}

function isUnloaded(prescription: Prescription, performance: Performance): boolean {
  return prescription.load === null && performance.load === 0;
}

function continueLoad(params: AdvanceLoadParams): number | null {
  return isUnloaded(params.prescription, params.performance) ? null : advanceLoad(params);
}

export function suggestLoad(params: SuggestLoadParams): number | null {
  const { prescription, performance } = params;
  return performance ? continueLoad({ ...params, performance }) : prescription.load;
}
