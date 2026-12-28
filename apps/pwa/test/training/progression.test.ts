import { describe, expect, it } from "vitest";

import { compileProgression } from "../../src/training/progression.ts";

const lastTime = { load: 60, reps: 8, reps_min: 5, reps_max: 8 };

describe("compileProgression", () => {
  it.each([
    { name: "adds a fixed amount", expression: "load + 2.5", expected: 62.5 },
    { name: "scales by a percentage", expression: "load * 1.025", expected: 61.5 },
    { name: "respects precedence", expression: "load + 2 * 5", expected: 70 },
    {
      name: "advances when the target was reached",
      expression: "reps >= reps_max ? load + 5 : load",
      expected: 65,
    },
    {
      name: "holds when the target was missed",
      expression: "reps > reps_max ? load + 5 : load",
      expected: 60,
    },
    {
      name: "combines conditions",
      expression: "reps < reps_min || reps == 8 ? load - 10 : load",
      expected: 50,
    },
    { name: "rounds to a plate step", expression: "round(load * 1.03, 2.5)", expected: 62.5 },
    { name: "caps the load", expression: "min(load + 5, 62)", expected: 62 },
    { name: "drops float noise", expression: "load + 0.1 + 0.2", expected: 60.3 },
  ])("$name", ({ expression, expected }) => {
    const compiled = compileProgression(expression);
    expect(compiled.ok && compiled.nextLoad(lastTime)).toBe(expected);
  });

  it.each([
    { name: "an unknown variable", expression: "load + bodyweight", code: "unknown_name" },
    {
      name: "an unknown variable in a branch not taken",
      expression: "load > 0 ? load : oops",
      code: "unknown_name",
    },
    { name: "an unknown function", expression: "sqrt(load)", code: "unknown_function" },
    { name: "a missing argument", expression: "round(load)", code: "needs_two_values" },
    { name: "an unknown operator", expression: "load % 5", code: "unknown_operator" },
    { name: "property access", expression: "load.constructor", code: "unsupported" },
    { name: "two expressions", expression: "load load", code: "unsupported" },
    { name: "a syntax error", expression: "load +", code: "syntax" },
    { name: "an empty expression", expression: " ", code: "unsupported" },
    { name: "text", expression: "'heavy'", code: "unsupported" },
  ])("rejects $name", ({ expression, code }) => {
    expect(compileProgression(expression)).toMatchObject({ ok: false, problem: { code } });
  });

  it.each([
    { name: "a division by zero", expression: "load / 0" },
    { name: "a negative load", expression: "load - 100" },
  ])("gives no load for $name", ({ expression }) => {
    const compiled = compileProgression(expression);
    expect(compiled.ok && compiled.nextLoad(lastTime)).toBeNull();
  });
});
