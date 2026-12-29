import { describe, expect, it } from "vitest";

import { upper } from "@sabi/core/fixture";

import { currentBlockId } from "../../src/state/current-block.ts";
import { createSets } from "../../src/training/sets.ts";

const { blocks } = upper;

describe("currentBlockId", () => {
  it.each([
    { name: "starts at the first block", done: [], pickedId: null, expected: "upper-1" },
    {
      name: "moves on when a block is done",
      done: ["upper-1"],
      pickedId: null,
      expected: "upper-2",
    },
    {
      name: "stays on a block the user picked",
      done: [],
      pickedId: "upper-2",
      expected: "upper-2",
    },
    {
      name: "stays at the last block when everything is done",
      done: ["upper-1", "upper-2"],
      pickedId: null,
      expected: "upper-2",
    },
  ])("$name", ({ done, pickedId, expected }) => {
    const doneIds: readonly string[] = done;
    const sets = blocks
      .flatMap((block) => createSets({ sessionId: "session", block, newId: () => "set" }))
      .map((set) => ({ ...set, completed_at: doneIds.includes(set.block_id) ? "done" : null }));
    expect(currentBlockId({ blocks, sets, pickedId })).toBe(expected);
  });
});
