import { describe, expect, it } from "vitest";

import { benchPress, doubleProgression, row, upperLower as program } from "@sabi/core/fixture";

import { readProgramDraft, writeProgramDraft } from "../../src/state/program-draft.ts";

const library = { exercises: [benchPress, row], progressions: [doubleProgression] };

const TEXT = `name: Upper/Lower
sessions:
  - name: Upper
    blocks:
      - exercise: Bench Press
        variant: Barbell
        reps: 5-8
        load: 60
        progression: Double
        sets: 3
        rest: 180
      - sets: 2
        rest: 90
        exercises:
          - exercise: Bench Press
            reps: 10
          - exercise: Row, "chest-supported"
            reps: 8-12
            load: 42.5
`;

describe("a program as YAML", () => {
  it("can be written and read back", () => {
    expect(writeProgramDraft(program, library)).toBe(TEXT);
    expect(readProgramDraft({ text: TEXT, program, library })).toEqual({
      ok: true,
      program,
      changedExercises: [],
    });
  });

  it.each([
    { name: "alone in its block", from: "Double", to: "Nope", line: 9 },
    { name: "in a superset", from: "load: 42.5", to: "progression: Nope", line: 19 },
  ])("points at an unknown progression of an exercise $name", ({ from, to, line }) => {
    const draft = readProgramDraft({ text: TEXT.replace(from, to), program, library });
    expect(draft).toEqual({
      ok: false,
      messages: [expect.stringMatching(new RegExp(`${line}.*Nope`))],
    });
  });
});
