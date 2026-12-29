import * as copy from "../copy.generated.ts";
import { ServerError, type ServerProblem } from "../errors/server-error.ts";
import type { ProgramYamlProblem } from "../program-yaml/problems.ts";
import type { ProgressionProblem } from "../training/progression.ts";

function explainProgramYaml(problem: ProgramYamlProblem): string {
  switch (problem.code) {
    case "syntax":
      return copy.program_yaml_syntax(problem);
    case "missing":
      return copy.program_yaml_missing(problem);
    case "unknown_field":
      return copy.program_yaml_unknown_field(problem);
    case "reps_format":
      return copy.program_yaml_reps_format;
    case "reps_order":
      return copy.program_yaml_reps_order;
    case "too_few_exercises":
      return copy.program_yaml_too_few_exercises;
    case "invalid":
      return copy.program_yaml_invalid(problem);
  }
}

export function programYamlProblemText(problem: ProgramYamlProblem): string {
  return copy.program_yaml_problem({ line: problem.line, problem: explainProgramYaml(problem) });
}

export function progressionProblemText(problem: ProgressionProblem): string {
  switch (problem.code) {
    case "syntax":
      return copy.library_progression_syntax(problem);
    case "unknown_name":
      return copy.library_progression_unknown_name(problem);
    case "unknown_function":
      return copy.library_progression_unknown_function(problem);
    case "unknown_operator":
      return copy.library_progression_unknown_operator(problem);
    case "needs_two_values":
      return copy.library_progression_needs_two_values(problem);
    case "unsupported":
      return copy.library_progression_unsupported;
  }
}

export function serverProblemText(problem: ServerProblem): string {
  switch (problem.code) {
    case "wrong_token":
      return copy.data_wrong_token;
    case "different_version":
      return copy.data_version_mismatch;
    case "new_database":
      return copy.data_new_database;
    case "refused":
      return copy.data_server_error(problem);
  }
}

export function errorText(error: unknown): string {
  return error instanceof ServerError ? serverProblemText(error.problem) : String(error);
}
