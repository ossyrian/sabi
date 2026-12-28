import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PowerSyncDatabase } from "@powersync/node";
import { describe, expect, it, onTestFinished } from "vitest";

import type { CrudTransaction, TransactionResult } from "@sabi/core";

import { powerSyncSchema } from "../../src/db/engines/powersync/schema.ts";
import { uploadTransactions } from "../../src/db/engines/powersync/upload.ts";

const success: TransactionResult = { status: "success" };
const notAttempted: TransactionResult = { status: "not_attempted" };
const retryable: TransactionResult = { status: "retryable_error", message: "database is down" };

function fatal(requiresClientHandling: boolean): TransactionResult {
  return {
    status: "fatal_error",
    requires_client_handling: requiresClientHandling,
    failed_operation: { error_code: "INVALID_DATA" },
  };
}

async function openWith(transactionSizes: readonly number[]): Promise<PowerSyncDatabase> {
  const database = new PowerSyncDatabase({
    schema: powerSyncSchema,
    database: {
      dbFilename: "upload.db",
      dbLocation: mkdtempSync(join(tmpdir(), "sabi-")),
      implementation: { type: "node:sqlite" },
    },
  });
  onTestFinished(async () => database.close());
  for (const [index, size] of transactionSizes.entries()) {
    await database.writeTransaction(async (transaction) => {
      for (let row = 0; row < size; row += 1) {
        await transaction.execute("insert into sets (id, position) values (?, ?)", [
          `${index}-${row}`,
          row,
        ]);
      }
    });
  }
  return database;
}

async function countQueued(database: PowerSyncDatabase): Promise<number> {
  const queued: unknown[] = [];
  for await (const transaction of database.getCrudTransactions()) queued.push(transaction);
  return queued.length;
}

describe("uploadTransactions", () => {
  it.each([
    { name: "keeps each local transaction together", sizes: [2, 1, 3], expected: [2, 1, 3] },
    { name: "never splits a large transaction", sizes: [900, 1], expected: [900] },
    { name: "sends at most 50 at a time", sizes: Array(60).fill(1), expected: Array(50).fill(1) },
  ])("$name", async ({ sizes, expected }) => {
    const database = await openWith(sizes);
    const sent: CrudTransaction[] = [];
    await uploadTransactions(database, async (transactions) => {
      sent.push(...transactions);
      return transactions.map(() => success);
    });
    expect(sent.map(({ crud }) => crud.length)).toEqual(expected);
    expect(await countQueued(database)).toBe(sizes.length - expected.length);
  });

  it.each([
    { name: "a rejected transaction", results: [success, fatal(false), notAttempted], left: 1 },
    { name: "every accepted transaction", results: [success, success, success], left: 0 },
  ])("removes $name from the queue", async ({ results, left }) => {
    const database = await openWith([1, 1, 1]);
    await uploadTransactions(database, async () => results);
    expect(await countQueued(database)).toBe(left);
  });

  it.each([
    { name: "a failure that can pass", results: [success, retryable, notAttempted], left: 2 },
    { name: "one that needs a decision", results: [success, fatal(true), notAttempted], left: 2 },
    { name: "an answer that does not match", results: [success], left: 3 },
  ])("keeps what follows $name, and tries again", async ({ results, left }) => {
    const database = await openWith([1, 1, 1]);
    await expect(uploadTransactions(database, async () => results)).rejects.toThrow();
    expect(await countQueued(database)).toBe(left);
  });
});
