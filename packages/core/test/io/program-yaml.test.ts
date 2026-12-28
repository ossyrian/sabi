import { describe, expect, it } from "vitest";

import { findExerciseLine, programYaml, type ProgramDocument } from "@sabi/core";

const pushDay: ProgramDocument = {
  name: "Push",
  notes: "Leave one rep",
  sessions: [
    {
      name: "Day 1",
      blocks: [
        {
          sets: 3,
          rest_seconds: 180,
          exercises: [
            {
              exercise: "Bench Press",
              variant: "Barbell",
              reps: { min: 5, max: 8 },
              load: 60,
              progression: "Double",
            },
          ],
        },
        {
          sets: 2,
          rest_seconds: 90,
          exercises: [
            {
              exercise: "Dip",
              variant: null,
              reps: { min: 10, max: 10 },
              load: null,
              progression: null,
            },
            {
              exercise: 'Row, "chest-supported"',
              variant: null,
              reps: { min: 8, max: 12 },
              load: 42.5,
              progression: "Slow",
            },
          ],
        },
      ],
    },
  ],
};

describe("programYaml", () => {
  it("restores the program it was written from", () => {
    expect(programYaml.unmarshal(programYaml.marshal(pushDay))).toEqual({
      ok: true,
      value: pushDay,
    });
  });

  it.each([
    { name: "a syntax error", text: "name: [", problem: { line: 1, code: "syntax" } },
    {
      name: "a missing field",
      text: "name: A\nsessions:\n  - blocks: []",
      problem: { line: 3, field: "name", code: "missing" },
    },
    {
      name: "a value of the wrong kind",
      text: "name: A\nsessions:\n  - name: B\n    blocks:\n      - { exercise: Dip, sets: many, reps: 5 }",
      problem: { line: 5, field: "sets", code: "invalid" },
    },
    {
      name: "reps that are not a range",
      text: "name: A\nsessions:\n  - name: B\n    blocks:\n      - { exercise: Dip, sets: 1, reps: lots }",
      problem: { line: 5, field: "reps", code: "reps_format" },
    },
    {
      name: "reversed reps",
      text: "name: A\nsessions:\n  - name: B\n    blocks:\n      - { exercise: Dip, sets: 1, reps: 8-5 }",
      problem: { line: 5, field: "reps", code: "reps_order" },
    },
    {
      name: "a superset of one exercise",
      text: "name: A\nsessions:\n  - name: B\n    blocks:\n      - { sets: 1, exercises: [{ exercise: Dip, reps: 5 }] }",
      problem: { line: 5, field: "exercises", code: "too_few_exercises" },
    },
    {
      name: "a misspelled key",
      text: "name: A\nsessions: []\nsesions: []",
      problem: { line: 1, code: "unknown_field", detail: "sesions" },
    },
  ])("points at $name", ({ text, problem }) => {
    const result = programYaml.unmarshal(text);
    expect(result.ok ? [] : result.problems).toEqual([expect.objectContaining(problem)]);
  });
});

describe("findExerciseLine", () => {
  it.each([
    { name: "a block with one exercise", block: 0, exercise: 0, expected: "Double" },
    { name: "an exercise in a list", block: 1, exercise: 1, expected: "Slow" },
  ])("finds a field in $name", ({ block, exercise, expected }) => {
    const text = programYaml.marshal(pushDay);
    const position = { session: 0, block, exercise };
    const line = findExerciseLine({ text, position, field: "progression" });
    expect(text.split("\n")[line - 1]).toContain(`progression: ${expected}`);
  });
});
