import {
  PermanentDatabaseError,
  TemporaryDatabaseError,
  type PermanentErrorCode,
} from "../../errors.ts";

const TEMPORARY = /^(E[A-Z_]+$|08|40|53|57|58)/;

const PERMANENT: readonly (readonly [RegExp, PermanentErrorCode])[] = [
  [/^22/, "INVALID_DATA"],
  [/^23505$/, "UNIQUE_VIOLATION"],
  [/^23/, "CONSTRAINT_VIOLATION"],
  [/^42/, "SCHEMA_MISMATCH"],
];

export function classifyPostgresError(
  error: unknown,
): TemporaryDatabaseError | PermanentDatabaseError {
  const message = error instanceof Error ? error.message : String(error);
  const code = error instanceof Error && "code" in error ? String(error.code) : null;
  if (code === null || TEMPORARY.test(code)) return new TemporaryDatabaseError(message);
  const [, permanentCode] = PERMANENT.find(([pattern]) => pattern.test(code)) ?? [];
  return new PermanentDatabaseError(permanentCode ?? "UNCLASSIFIED_ERROR", message);
}
