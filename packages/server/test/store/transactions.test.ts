import type { RejectedWrite } from "@sabi/core/db/base";
import { DatabaseUnavailableError } from "@sabi/core/errors";
import { describe, expect, it, onTestFinished } from "vitest";

import type { Transaction } from "../../src/schemas/data.ts";
import { openEngine } from "../../src/store/engine.ts";
import { applyTransactions } from "../../src/store/transactions.ts";

const transactions: Transaction[] = [
  { crud: [{ op: "DELETE", table: "exercises", id: "bench" }] },
  { crud: [{ op: "DELETE", table: "exercises", id: "row" }] },
];

describe("a transaction that fails", () => {
  it.each([
    {
      name: "is left on the device while the database is unavailable",
      error: new DatabaseUnavailableError("down"),
      status: "retryable_error",
      kept: [],
    },
    {
      name: "is rejected and kept when the server has a bug",
      error: new TypeError("a bug"),
      status: "fatal_error",
      kept: [
        {
          error_code: "UNCLASSIFIED_ERROR",
          message: "TypeError: a bug",
          operations: JSON.stringify(transactions[0]?.crud),
        },
      ],
    },
  ])("$name", async ({ error, status, kept }) => {
    const engine = await openEngine({ engine: "local", url: "memory://" });
    onTestFinished(async () => engine.close());
    const rejected: RejectedWrite[] = [];
    const transaction = async (): Promise<never> => {
      throw error;
    };
    const results = await applyTransactions(
      { ...engine, transaction, addRejectedWrite: async (write) => void rejected.push(write) },
      transactions,
    );
    expect(results).toMatchObject([{ status }, { status: "not_attempted" }]);
    expect(rejected).toMatchObject(kept);
  });
});
