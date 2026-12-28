import { describe, expect, it } from "vitest";

import type { WorkoutSet } from "@sabi/core";

import { addSet, completeSet, loggedSets } from "../../src/training/sets.ts";
import { CREATED_AT } from "../program-fixture.ts";
import { startUpper } from "../start-upper.ts";

describe("completeSet", () => {
  it.each([
    { name: "logs the target when reps were left blank", reps: null, expected: 8 },
    { name: "keeps the reps that were entered", reps: 4, expected: 4 },
  ])("$name", ({ reps, expected }) => {
    const { session, sets } = startUpper(null);
    const [set] = sets;
    const [block] = session.blocks;
    if (set?.type !== "single" || !block) throw new Error("missing set");
    const entered: WorkoutSet = { ...set, entries: [{ ...set.entries[0], reps }] };
    const completed = completeSet({ set: entered, block, completedAt: CREATED_AT });
    expect(completed.entries[0].reps).toBe(expected);
    expect(loggedSets([completed, ...sets.slice(1)])).toEqual([completed]);
  });
});

describe("addSet", () => {
  it("repeats the previous load in an added set", () => {
    const { session, sets } = startUpper(8);
    const [block] = session.blocks;
    if (!block) throw new Error("missing block");
    const added = addSet({ session, block, sets, newId: () => "added" });
    expect(added).toMatchObject({
      id: "added",
      position: 3,
      entries: [{ load: 62.5, reps: null }],
    });
  });
});
