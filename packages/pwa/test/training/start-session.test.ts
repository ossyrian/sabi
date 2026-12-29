import { describe, expect, it } from "vitest";

import { doubleProgression, upper, upperLower } from "@sabi/core/fixture";

import { performanceKey } from "../../src/training/performance.ts";
import { startSession } from "../../src/training/start-session.ts";

describe("startSession", () => {
  it.each([
    { name: "uses the planned load the first time", performed: [], expected: 60 },
    { name: "advances after the target was reached", performed: [8], expected: 62.5 },
    { name: "holds after the target was missed", performed: [7], expected: 60 },
  ])("$name", ({ performed, expected }) => {
    const { sets } = startSession({
      program: upperLower,
      planned: upper,
      performances: new Map(
        performed.map((reps) => [performanceKey("bench", "bench-barbell"), { load: 60, reps }]),
      ),
      progressions: [doubleProgression],
      newId: () => "new",
      startedAt: "2026-01-05T09:00:00.000Z",
    });
    expect(sets.map(({ type, entries }) => [type, entries[0].load])).toEqual([
      ["single", expected],
      ["single", expected],
      ["single", expected],
      ["multi", null],
      ["multi", null],
    ]);
  });
});
