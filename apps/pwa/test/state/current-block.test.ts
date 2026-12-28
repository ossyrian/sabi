import { describe, expect, it } from "vitest";

import { currentBlockId } from "../../src/state/current-block.ts";
import { CREATED_AT } from "../program-fixture.ts";
import { startUpper } from "../start-upper.ts";

describe("currentBlockId", () => {
  it.each([
    { name: "starts at the first block", completed: 0, picked: null, expected: 0 },
    { name: "moves on when a block is done", completed: 3, picked: null, expected: 1 },
    { name: "stays on a block the user picked", completed: 0, picked: 1, expected: 1 },
  ])("$name", ({ completed, picked, expected }) => {
    const { session, sets } = startUpper(null);
    const progressed = sets.map((set, index) =>
      index < completed ? { ...set, completed_at: CREATED_AT } : set,
    );
    const pickedId = picked === null ? null : (session.blocks[picked]?.id ?? null);
    expect(currentBlockId({ blocks: session.blocks, sets: progressed, pickedId })).toBe(
      session.blocks[expected]?.id,
    );
  });
});
