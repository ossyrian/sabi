import { describe, expect, it } from "vitest";

import { findProgramYamlProblems } from "../../src/program-yaml/problems.ts";

const BLOCKS = "name: A\nsessions:\n  - name: B\n    blocks:\n      -";

describe("findProgramYamlProblems", () => {
  it.each([
    { name: "a syntax error", text: "name: [", problem: { line: 1, code: "syntax" } },
    {
      name: "a missing field",
      text: "name: A\nsessions:\n  - blocks: []",
      problem: { line: 3, field: "name", code: "missing" },
    },
    {
      name: "a misspelled key",
      text: "name: A\nsessions: []\nsesions: []",
      problem: { line: 3, field: "sesions", code: "unknown_field" },
    },
    {
      name: "a value of the wrong kind",
      text: `${BLOCKS} { exercise: Dip, sets: many, reps: 5 }`,
      problem: { line: 5, field: "sets", code: "invalid" },
    },
    {
      name: "reps that are not a range",
      text: `${BLOCKS} { exercise: Dip, sets: 1, reps: lots }`,
      problem: { line: 5, field: "reps", code: "reps_format" },
    },
    {
      name: "a superset of one exercise",
      text: `${BLOCKS} { sets: 1, exercises: [{ exercise: Dip, reps: 5 }] }`,
      problem: { line: 5, field: "exercises", code: "too_few_exercises" },
    },
    {
      name: "reversed reps in a superset",
      text: `${BLOCKS} sets: 1\n        exercises:\n          - { exercise: Dip, reps: 5 }\n          - { exercise: Row, reps: 8-5 }`,
      problem: { line: 8, field: "reps", code: "reps_order" },
    },
  ])("points at $name", ({ text, problem }) => {
    expect(findProgramYamlProblems(text)).toEqual([expect.objectContaining(problem)]);
  });
});
