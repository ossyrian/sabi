import pg from "pg";
import { describe, expect, it } from "vitest";

import { PermanentDatabaseError, TemporaryDatabaseError } from "@sabi/core";

import { classifyPostgresError } from "../../src/db/engines/postgres/errors.ts";

function databaseError(code: string): Error {
  return Object.assign(new pg.DatabaseError("failed", 0, "error"), { code });
}

describe("classifyPostgresError", () => {
  it.each([
    { name: "a serialization failure", code: "40001" },
    { name: "a deadlock", code: "40P01" },
    { name: "a shutdown", code: "57P01" },
    { name: "too many connections", code: "53300" },
    { name: "a refused connection", code: "ECONNREFUSED" },
  ])("$name can pass", ({ code }) => {
    expect(classifyPostgresError(databaseError(code))).toBeInstanceOf(TemporaryDatabaseError);
  });

  it("a connection that ends without a code can pass", () => {
    const error = new Error("Connection terminated unexpectedly");
    expect(classifyPostgresError(error)).toBeInstanceOf(TemporaryDatabaseError);
  });

  it.each([
    { name: "a value that cannot be stored", code: "22P05", expected: "INVALID_DATA" },
    { name: "a repeated key", code: "23505", expected: "UNIQUE_VIOLATION" },
    { name: "another constraint", code: "23P01", expected: "CONSTRAINT_VIOLATION" },
    { name: "a missing column", code: "42703", expected: "SCHEMA_MISMATCH" },
    { name: "anything else", code: "XX000", expected: "UNCLASSIFIED_ERROR" },
  ])("$name cannot pass", ({ code, expected }) => {
    const classified = classifyPostgresError(databaseError(code));
    expect(classified).toBeInstanceOf(PermanentDatabaseError);
    expect(classified).toMatchObject({ code: expected });
  });
});
