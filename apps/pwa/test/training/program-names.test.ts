import { describe, expect, it } from "vitest";

import { nameProgram, resolveProgram } from "../../src/training/program-names.ts";
import { benchPress, CREATED_AT, library, sequentialIds, upperLower } from "../program-fixture.ts";

const resolveParams = {
  library,
  program: upperLower,
  newId: sequentialIds(),
  createdAt: CREATED_AT,
};

const press = {
  variant: null,
  reps: { min: 5, max: 5 },
  load: null,
  progression: null,
};

describe("resolveProgram", () => {
  it("restores the program that was named", () => {
    const document = nameProgram(upperLower, library);
    expect(resolveProgram({ ...resolveParams, document })).toEqual({
      ok: true,
      program: upperLower,
      changedExercises: [],
    });
  });

  it("matches names without regard to case and creates what the library lacks", () => {
    const smith = { exercise: "bench press", variant: "Smith machine" };
    const blocks = [smith, { exercise: "Dip" }, { exercise: "dip" }].map((line) => ({
      sets: 3,
      rest_seconds: 60,
      exercises: [{ ...press, ...line }],
    }));
    const resolved = resolveProgram({
      ...resolveParams,
      document: { name: "Push", notes: null, sessions: [{ name: "Day 1", blocks }] },
    });
    if (!resolved.ok) throw new Error(JSON.stringify(resolved.unknownProgressions));
    const [bench, dip] = resolved.changedExercises;
    expect(resolved.changedExercises).toHaveLength(2);
    expect(bench?.variants.map((variant) => variant.name)).toEqual([
      ...benchPress.variants.map((variant) => variant.name),
      "Smith machine",
    ]);
    expect(dip?.name).toBe("Dip");
    const resolvedBlocks = resolved.program.sessions[0]?.blocks ?? [];
    expect(resolvedBlocks.map((block) => block.exercises[0]?.exercise_id)).toEqual([
      "bench",
      dip?.id,
      dip?.id,
    ]);
  });
});
