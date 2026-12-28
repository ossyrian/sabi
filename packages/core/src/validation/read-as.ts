import type { Static, TSchema } from "typebox";
import { Value } from "typebox/value";

export class InvalidDataError extends Error {}

export function describeMismatch(schema: TSchema, value: unknown): string {
  return Value.Errors(schema, value)
    .map((error) => `${error.instancePath || "/"} ${error.message}`)
    .join("; ");
}

export function readAs<Schema extends TSchema>(schema: Schema, value: unknown): Static<Schema> {
  if (Value.Check(schema, value)) return value;
  throw new InvalidDataError(describeMismatch(schema, value));
}
