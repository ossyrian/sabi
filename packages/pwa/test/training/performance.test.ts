import { describe, expect, it } from "vitest";

import { summarizePerformance } from "../../src/training/performance.ts";

describe("summarizePerformance", () => {
  it.each([
    {
      name: "takes the fewest reps at the heaviest load",
      entries: [
        { load: 60, reps: 8 },
        { load: 60, reps: 6 },
        { load: 40, reps: 3 },
      ],
      expected: { load: 60, reps: 6 },
    },
    {
      name: "counts an exercise without load as zero",
      entries: [{ load: null, reps: 12 }],
      expected: { load: 0, reps: 12 },
    },
    { name: "is absent when nothing was logged", entries: [], expected: null },
  ])("$name", ({ entries, expected }) => {
    expect(summarizePerformance(entries)).toEqual(expected);
  });
});
