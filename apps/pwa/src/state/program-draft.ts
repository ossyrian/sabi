import { findExerciseLine, programYaml, type Exercise, type Program } from "@sabi/core";

import * as copy from "../copy.generated.ts";
import { nameProgram, resolveProgram, type Library } from "../training/program-names.ts";
import { programYamlProblemText } from "../wording/problem-text.ts";

export type ProgramDraft =
  | {
      readonly ok: true;
      readonly program: Program;
      readonly changedExercises: readonly Exercise[];
    }
  | { readonly ok: false; readonly messages: readonly string[] };

export type ReadProgramDraftParams = {
  readonly text: string;
  readonly program: Program;
  readonly library: Library;
};

export function writeProgramDraft(program: Program, library: Library): string {
  return programYaml.marshal(nameProgram(program, library));
}

export function readProgramDraft(params: ReadProgramDraftParams): ProgramDraft {
  const { text, program, library } = params;
  const parsed = programYaml.unmarshal(text);
  if (!parsed.ok) return { ok: false, messages: parsed.problems.map(programYamlProblemText) };

  const resolved = resolveProgram({
    document: parsed.value,
    library,
    program,
    newId: () => crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  });
  if (resolved.ok) return resolved;
  const messages = resolved.unknownProgressions.map(({ name, position }) =>
    copy.program_yaml_problem({
      line: findExerciseLine({ text, position, field: "progression" }),
      problem: copy.program_yaml_unknown_progression({ name }),
    }),
  );
  return { ok: false, messages };
}
