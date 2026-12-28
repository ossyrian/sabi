import { describe, expect, it } from "vitest";

import { readProgramDraft, writeProgramDraft } from "../../src/state/program-draft.ts";
import { library, upperLower } from "../program-fixture.ts";

describe("readProgramDraft", () => {
  it("restores the program it was written from", () => {
    const text = writeProgramDraft(upperLower, library);
    expect(readProgramDraft({ text, program: upperLower, library })).toEqual({
      ok: true,
      program: upperLower,
      changedExercises: [],
    });
  });

  it("points at the line of a progression that the library lacks", () => {
    const text = writeProgramDraft(upperLower, library).replace("Double", "Nope");
    const line = text.split("\n").findIndex((item) => item.includes("Nope")) + 1;
    const draft = readProgramDraft({ text, program: upperLower, library });
    expect(draft.ok ? [] : draft.messages).toEqual([
      expect.stringMatching(new RegExp(`${line}.*Nope`)),
    ]);
  });
});
