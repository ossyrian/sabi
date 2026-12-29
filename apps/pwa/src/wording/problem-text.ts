import { toError } from "@sabi/core/errors/explain-error";

import * as copy from "../copy.generated.ts";
import type { ProgramYamlProblem } from "../program-yaml/problems.ts";
import { ServerError, type ServerProblem } from "../sync/server-client.ts";
import type { ProgressionProblem } from "../training/progression.ts";

type Explanations<Problem extends { readonly code: string }> = Readonly<
  Record<Problem["code"], (problem: Problem) => string>
>;

const PROGRAM_YAML: Explanations<ProgramYamlProblem> = {
  syntax: copy.program_yaml_syntax,
  missing: copy.program_yaml_missing,
  unknown_field: copy.program_yaml_unknown_field,
  reps_format: () => copy.program_yaml_reps_format,
  reps_order: () => copy.program_yaml_reps_order,
  too_few_exercises: () => copy.program_yaml_too_few_exercises,
  invalid: copy.program_yaml_invalid,
};

export function programYamlProblemText(problem: ProgramYamlProblem): string {
  return copy.program_yaml_problem({
    line: problem.line,
    problem: PROGRAM_YAML[problem.code](problem),
  });
}

const PROGRESSION: Readonly<Record<ProgressionProblem["code"], (detail: string) => string>> = {
  syntax: (detail) => copy.library_progression_syntax({ detail }),
  unknown_name: (name) => copy.library_progression_unknown_name({ name }),
  unknown_function: (name) => copy.library_progression_unknown_function({ name }),
  unknown_operator: (name) => copy.library_progression_unknown_operator({ name }),
  needs_two_values: (name) => copy.library_progression_needs_two_values({ name }),
  unsupported: () => copy.library_progression_unsupported,
};

export function progressionProblemText({ code, detail }: ProgressionProblem): string {
  return PROGRESSION[code](detail);
}

const SERVER = {
  wrong_token: copy.data_wrong_token,
  different_version: copy.data_version_mismatch,
  new_database: copy.data_new_database,
};

export function serverProblemText(problem: ServerProblem): string {
  return problem.code === "refused" ? copy.data_server_error(problem) : SERVER[problem.code];
}

export function errorText(error: unknown): string {
  return error instanceof ServerError ? serverProblemText(error.problem) : toError(error).message;
}
