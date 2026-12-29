import { describe, expect, it } from "vitest";

import { upper } from "@sabi/core/fixture";

import { addSet, completeSet, createSets, mapEntries } from "../../src/training/sets.ts";

const sessionId = "session";
function newId(): string {
  return "added";
}

const planned = upper.blocks.slice(0, 1).map((block) => ({
  block,
  sets: createSets({ sessionId, block, newId }),
}));

describe.each(planned)("the sets of a block", ({ block, sets }) => {
  it.each([
    { name: "log the target when reps were left blank", reps: null, expected: 8 },
    { name: "keep the reps that were entered", reps: 4, expected: 4 },
  ])("$name", ({ reps, expected }) => {
    const completed = sets
      .map((set) => mapEntries(set, (entry) => ({ ...entry, reps })))
      .map((set) => completeSet({ set, block, completedAt: "2026-01-05T09:00:00.000Z" }));
    expect(completed.map(({ entries }) => entries[0].reps)).toEqual([expected, expected, expected]);
  });

  it("repeat the previous load in an added set", () => {
    const heavier = sets.map((set) => mapEntries(set, (entry) => ({ ...entry, load: 62.5 })));
    expect(addSet({ sessionId, block, sets: heavier, newId })).toMatchObject({
      position: 3,
      entries: [{ load: 62.5, reps: null }],
    });
  });
});
