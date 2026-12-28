export type PermanentErrorCode =
  | "INVALID_DATA"
  | "UNIQUE_VIOLATION"
  | "CONSTRAINT_VIOLATION"
  | "SCHEMA_MISMATCH"
  | "UNCLASSIFIED_ERROR";

export class TemporaryDatabaseError extends Error {}

export class PermanentDatabaseError extends Error {
  readonly code: PermanentErrorCode;

  constructor(code: PermanentErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}
