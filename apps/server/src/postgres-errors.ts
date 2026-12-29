import { explainError } from "@sabi/core/errors/explain-error";
import { DrizzleQueryError } from "drizzle-orm";
import Type from "typebox";
import { Value } from "typebox/value";

export type PermanentErrorCode =
  | "INVALID_DATA"
  | "UNIQUE_VIOLATION"
  | "CONSTRAINT_VIOLATION"
  | "SCHEMA_MISMATCH"
  | "UNCLASSIFIED_ERROR";

export type DatabaseFailure = {
  readonly code: PermanentErrorCode | "TEMPORARY";
  readonly message: string;
};

const CODES: readonly (readonly [RegExp, DatabaseFailure["code"]])[] = [
  [/^(E[A-Z_]+$|08|40|53|57|58)/, "TEMPORARY"],
  [/^22/, "INVALID_DATA"],
  [/^23505$/, "UNIQUE_VIOLATION"],
  [/^23/, "CONSTRAINT_VIOLATION"],
  [/^42/, "SCHEMA_MISMATCH"],
];

const codedErrorSchema = Type.Object({ code: Type.String() });

function causeOf(error: unknown): unknown {
  return error instanceof DrizzleQueryError ? error.cause : error;
}

function classifyCode(postgresCode: string): DatabaseFailure["code"] {
  const [code = "UNCLASSIFIED_ERROR"] = CODES.filter(([pattern]) => pattern.test(postgresCode)).map(
    ([, failure]) => failure,
  );
  return code;
}

export function classifyPostgresError(error: unknown): DatabaseFailure {
  const cause = causeOf(error);
  return {
    code: Value.Check(codedErrorSchema, cause) ? classifyCode(cause.code) : "TEMPORARY",
    message: explainError(cause),
  };
}
