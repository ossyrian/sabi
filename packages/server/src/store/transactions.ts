/**
 * A transaction is a group of changes that a device made together while it used its local
 * database. This module writes uploaded transactions to the database of the server and returns one
 * result for each.
 * @module
 */
import type { PostgresEngine, Rows } from "@sabi/core/db/postgres/base";
import { DatabaseUnavailableError, RejectedRowError } from "@sabi/core/errors";

import type { Change, Transaction, TransactionResult } from "../schemas/data.ts";

type Rejection = { readonly error_code: string; readonly message: string };

function explainRejection(error: unknown): Rejection {
  return error instanceof RejectedRowError
    ? { error_code: "INVALID_DATA", message: error.message }
    : { error_code: "UNCLASSIFIED_ERROR", message: String(error) };
}

type FailedTransaction = {
  readonly engine: PostgresEngine;
  readonly transaction: Transaction;
  readonly index: number;
};

async function reject(error: unknown, failed: FailedTransaction): Promise<TransactionResult> {
  const { engine, transaction, index } = failed;
  const rejection = explainRejection(error);
  const id = crypto.randomUUID();
  console.error("rejected a transaction:", { id, index, error });
  await engine.addRejectedWrite({
    ...rejection,
    id,
    operations: JSON.stringify(transaction.crud),
    rejected_at: new Date().toISOString(),
  });
  return {
    status: "fatal_error",
    requires_client_handling: false,
    message: rejection.message,
    failed_operation: { ...rejection, operation_index: index },
  };
}

async function settle(error: unknown, failed: FailedTransaction): Promise<TransactionResult> {
  return error instanceof DatabaseUnavailableError
    ? { status: "retryable_error", message: error.message }
    : reject(error, failed);
}

async function applyChange(rows: Rows, change: Change): Promise<void> {
  const { table, id, op_data: cells } = change;
  switch (change.op) {
    case "PUT":
      return rows.upsert({ table, id, cells });
    case "PATCH":
      return rows.update({ table, id, cells });
    case "DELETE":
      return rows.delete({ table, id });
  }
}

async function applyTransaction(
  engine: PostgresEngine,
  transaction: Transaction,
): Promise<TransactionResult> {
  let index = 0;
  try {
    await engine.transaction(async (rows) => {
      for (const [at, change] of transaction.crud.entries()) {
        index = at;
        await applyChange(rows, change);
      }
    });
    return { status: "success" };
  } catch (error) {
    return settle(error, { engine, transaction, index });
  }
}

export async function applyTransactions(
  engine: PostgresEngine,
  transactions: readonly Transaction[],
): Promise<TransactionResult[]> {
  const results: TransactionResult[] = [];
  const applyNext = async (transaction: Transaction): Promise<TransactionResult> =>
    results.every(({ status }) => status === "success")
      ? applyTransaction(engine, transaction)
      : { status: "not_attempted" };
  for (const transaction of transactions) {
    results.push(await applyNext(transaction));
  }
  return results;
}
