import { describe, expect, it } from "vitest";

import { createBlock, moveItem, substituteExercise } from "../../src/training/blocks.ts";
import { completeSet } from "../../src/training/sets.ts";
import { CREATED_AT } from "../program-fixture.ts";
import { startUpper } from "../start-upper.ts";

describe("substituteExercise", () => {
  it("substitutes an exercise only in the sets still to do", () => {
    const { session, sets } = startUpper(null);
    const [block] = session.blocks;
    const [first] = sets;
    if (!block || !first) throw new Error("missing block");
    const done = completeSet({ set: first, block, completedAt: CREATED_AT });
    const result = substituteExercise({
      block,
      sets: [done, ...sets.slice(1, 3)],
      index: 0,
      replacement: { exercise_id: "row", variant_id: null, load: 40 },
    });
    expect(result.block.exercises[0]).toMatchObject({
      exercise_id: "row",
      reps: { min: 5, max: 8 },
    });
    expect(result.changedSets.map((set) => set.entries[0])).toEqual([
      { exercise_id: "row", variant_id: null, load: 40, reps: null },
      { exercise_id: "row", variant_id: null, load: 40, reps: null },
    ]);
  });
});

describe("createBlock", () => {
  it("groups several added exercises into one block", () => {
    const block = createBlock(
      [
        { exercise_id: "bench", variant_id: null, load: null },
        { exercise_id: "row", variant_id: null, load: 40 },
      ],
      () => "block",
    );
    expect(block.exercises.map((exercise) => exercise.exercise_id)).toEqual(["bench", "row"]);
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
