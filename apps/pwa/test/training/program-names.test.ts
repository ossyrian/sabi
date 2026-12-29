import { describe, expect, it } from "vitest";

import { benchPress, row, upperLower } from "@sabi/core/fixture";

import { resolveProgram } from "../../src/training/program-names.ts";

const press = { variant: null, reps: { min: 5, max: 5 }, load: null, progression: null };

describe("resolveProgram", () => {
  it("matches names without regard to case and creates what the library lacks", () => {
    const smith = { exercise: "bench press", variant: "Smith machine" };
    const blocks = [smith, { exercise: "Dip" }, { exercise: "dip" }].map((line) => ({
      sets: 3,
      rest_seconds: 60,
      exercises: [{ ...press, ...line }],
    }));
    let count = 0;
    const resolved = resolveProgram({
      library: { exercises: [benchPress, row], progressions: [] },
      program: upperLower,
      newId: () => `new-${(count += 1)}`,
      createdAt: "2026-01-05T09:00:00.000Z",
      document: { name: "Push", notes: null, sessions: [{ name: "Day 1", blocks }] },
    });
    const smithId = "new-1";
    const dipId = "new-3";
    expect(resolved).toMatchObject({
      ok: true,
      changedExercises: [
        {
          name: "Bench Press",
          variants: [...benchPress.variants, { id: smithId, name: "Smith machine" }],
        },
        { id: dipId, name: "Dip" },
      ],
      program: {
        sessions: [
          {
            blocks: [
              { exercises: [{ exercise_id: "bench", variant_id: smithId }] },
              { exercises: [{ exercise_id: dipId }] },
              { exercises: [{ exercise_id: dipId }] },
            ],
          },
        ],
      },
    });
  });
});
