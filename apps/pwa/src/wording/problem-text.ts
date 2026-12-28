import type { ProgramYamlProblem } from "@sabi/core";

import * as copy from "../copy.generated.ts";
import { ServerError, type ServerProblem } from "../sync/server-client.ts";
import type { ProgressionProblem } from "../training/progression.ts";

function explainProgramYaml({ code, field, detail }: ProgramYamlProblem): string {
  switch (code) {
    case "syntax":
      return copy.program_yaml_syntax({ detail });
    case "missing":
      return copy.program_yaml_missing({ field: field ?? "" });
    case "unknown_field":
      return copy.program_yaml_unknown_field({ field: detail });
    case "reps_format":
      return copy.program_yaml_reps_format;
    case "reps_order":
      return copy.program_yaml_reps_order;
    case "too_few_exercises":
      return copy.program_yaml_too_few_exercises;
    case "invalid":
      return copy.program_yaml_invalid({ field: field ?? "" });
  }
}

export function programYamlProblemText(problem: ProgramYamlProblem): string {
  return copy.program_yaml_problem({ line: problem.line, problem: explainProgramYaml(problem) });
}

export function progressionProblemText({ code, detail }: ProgressionProblem): string {
  switch (code) {
    case "syntax":
      return copy.library_progression_syntax({ detail });
    case "unknown_name":
      return copy.library_progression_unknown_name({ name: detail });
    case "unknown_function":
      return copy.library_progression_unknown_function({ name: detail });
    case "unknown_operator":
      return copy.library_progression_unknown_operator({ name: detail });
    case "needs_two_values":
      return copy.library_progression_needs_two_values({ name: detail });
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
  if (error instanceof ServerError) return serverProblemText(error.problem);
  return error instanceof Error ? error.message : String(error);
}
