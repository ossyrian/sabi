import { describe, expect, it } from "vitest";

import { classifyPostgresError } from "../src/postgres-errors.ts";

describe("classifyPostgresError", () => {
  it.each([
    { name: "a serialization failure", code: "40001", expected: "TEMPORARY" },
    { name: "a deadlock", code: "40P01", expected: "TEMPORARY" },
    { name: "a shutdown", code: "57P01", expected: "TEMPORARY" },
    { name: "too many connections", code: "53300", expected: "TEMPORARY" },
    { name: "a refused connection", code: "ECONNREFUSED", expected: "TEMPORARY" },
    { name: "a connection that ends", code: undefined, expected: "TEMPORARY" },
    { name: "a value that cannot be stored", code: "22P05", expected: "INVALID_DATA" },
    { name: "a repeated key", code: "23505", expected: "UNIQUE_VIOLATION" },
    { name: "another constraint", code: "23P01", expected: "CONSTRAINT_VIOLATION" },
    { name: "a missing column", code: "42703", expected: "SCHEMA_MISMATCH" },
    { name: "anything else", code: "XX000", expected: "UNCLASSIFIED_ERROR" },
  ])("reads $name as $expected", ({ code, expected }) => {
    const error = Object.assign(new Error("failed"), { code });
    expect(classifyPostgresError(error).code).toBe(expected);
  });
});
