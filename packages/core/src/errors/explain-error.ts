import { AssertError } from "typebox/value";

type ValidationProblem = AssertError["cause"]["errors"][number];

function describeProblem({ instancePath, keyword, message }: ValidationProblem): string {
  const problem = keyword === "boolean" ? "is not a known field" : message;
  return `/${instancePath.slice(1)} ${problem}`;
}

export function toError(thrown: unknown): Error {
  return thrown instanceof Error ? thrown : new Error(String(thrown));
}

export function explainError(thrown: unknown): string {
  return thrown instanceof AssertError
    ? thrown.cause.errors.map(describeProblem).join("; ")
    : toError(thrown).message;
}
