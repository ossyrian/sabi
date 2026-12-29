import type { Exercise } from "@sabi/core/models/exercise";
import type { Program } from "@sabi/core/models/program";
import { Value } from "typebox/value";

import * as copy from "../copy.generated.ts";
import { programYaml } from "../program-yaml/format.ts";
import { findExerciseLine, findProgramYamlProblems } from "../program-yaml/problems.ts";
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
  return Value.Encode(programYaml, nameProgram(program, library));
}

function resolveDraft({ text, program, library }: ReadProgramDraftParams): ProgramDraft {
  const resolved = resolveProgram({
    document: Value.Decode(programYaml, text),
    library,
    program,
    newId: () => crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  });
  if (resolved.ok) {
    return resolved;
  }
  const messages = resolved.unknownProgressions.map(({ name, position }) =>
    copy.program_yaml_problem({
      line: findExerciseLine({ text, position, field: "progression" }),
      problem: copy.program_yaml_unknown_progression({ name }),
    }),
  );
  return { ok: false, messages };
}

export function readProgramDraft(params: ReadProgramDraftParams): ProgramDraft {
  const problems = findProgramYamlProblems(params.text);
  return problems.length > 0
    ? { ok: false, messages: problems.map(programYamlProblemText) }
    : resolveDraft(params);
}
