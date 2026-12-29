import { describe, expect, it } from "vitest";

import { upper } from "@sabi/core/fixture";

import { moveItem, substituteExercise } from "../../src/training/blocks.ts";
import { createSets } from "../../src/training/sets.ts";

describe("substituteExercise", () => {
  it.each(upper.blocks.slice(0, 1))("changes only the sets still to do", (block) => {
    const sets = createSets({ sessionId: "session", block, newId: () => "set" }).map((set) => ({
      ...set,
      completed_at: set.position === 0 ? "done" : null,
    }));
    const replacement = { exercise_id: "row", variant_id: null, load: 40 };
    const result = substituteExercise({ block, sets, index: 0, replacement });
    expect(result.block.exercises).toMatchObject([{ ...replacement, reps: { min: 5, max: 8 } }]);
    expect(result.changedSets).toMatchObject([
      { position: 1, entries: [{ ...replacement, reps: null }] },
      { position: 2, entries: [{ ...replacement, reps: null }] },
    ]);
  });
});

describe("moveItem", () => {
  it.each([
    { name: "moves down", from: 0, to: 1, expected: ["b", "a", "c"] },
    { name: "moves up", from: 2, to: 0, expected: ["c", "a", "b"] },
    { name: "ignores a move past the end", from: 2, to: 3, expected: ["a", "b", "c"] },
    { name: "ignores a move before the start", from: 0, to: -1, expected: ["a", "b", "c"] },
  ])("$name", ({ from, to, expected }) => {
    expect(moveItem({ items: ["a", "b", "c"], from, to })).toEqual(expected);
  });
});
