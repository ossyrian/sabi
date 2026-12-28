import { describe, expect, it } from "vitest";

import type { WorkoutSet } from "@sabi/core";

import { startUpper } from "../start-upper.ts";

function firstLoads(sets: readonly WorkoutSet[]): (number | null)[] {
  return sets.slice(0, 3).map((set) => set.entries[0].load);
}

describe("startSession", () => {
  it("creates every planned set, single or multi by its number of exercises", () => {
    const { sets } = startUpper(null);
    expect(sets.map((set) => set.type)).toEqual(["single", "single", "single", "multi", "multi"]);
    expect(sets.every((set) => set.completed_at === null)).toBe(true);
  });

  it.each([
    { name: "uses the planned load the first time", reps: null, expected: 60 },
    { name: "advances after the target was reached", reps: 8, expected: 62.5 },
    { name: "holds after the target was missed", reps: 7, expected: 60 },
  ])("$name", ({ reps, expected }) => {
    expect(firstLoads(startUpper(reps).sets)).toEqual([expected, expected, expected]);
  });
});
