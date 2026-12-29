/**
 * This module is the adapter between TypeBox and Hono. Standard Schema is the interface that Hono
 * uses to validate requests and responses.
 * @module
 */
import type { StandardSchema } from "hono/handler";
import type { Static, TSchema } from "typebox";
import { Value } from "typebox/value";

export function standardSchema<Schema extends TSchema>(
  schema: Schema,
): StandardSchema<Static<Schema>> {
  return {
    "~standard": {
      validate: (value) =>
        Value.Check(schema, value)
          ? { value }
          : {
              issues: Value.Errors(schema, value).map(({ message, instancePath }) => ({
                message,
                path: instancePath.split("/").slice(1),
              })),
            },
    },
  };
}
