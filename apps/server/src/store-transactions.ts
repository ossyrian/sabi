import {
  InvalidDataError,
  PermanentDatabaseError,
  rows,
  TABLE_NAMES,
  TemporaryDatabaseError,
  type CrudEntry,
  type CrudTransaction,
  type Engine,
  type PermanentErrorCode,
  type TableName,
  type TransactionResult,
} from "@sabi/core";

class RejectedOperation extends Error {
  readonly code: PermanentErrorCode;
  readonly index: number;

  constructor(error: PermanentDatabaseError, index: number) {
    super(error.message);
    this.code = error.code;
    this.index = index;
  }
}

function findTable(name: string): TableName {
  const table = TABLE_NAMES.find((candidate) => candidate === name);
  if (!table) throw new PermanentDatabaseError("SCHEMA_MISMATCH", `unknown table: ${name}`);
  return table;
}

type InsertParams<Table extends TableName> = {
  readonly engine: Engine;
  readonly table: Table;
  readonly id: string;
  readonly cells: Readonly<Record<string, unknown>>;
};

async function insertOrUpdate<Table extends TableName>(params: InsertParams<Table>): Promise<void> {
  const { engine, table, id, cells } = params;
  const row = rows.decode(table, { ...cells, id });
  await engine.write({ table, rows: [row], existing: "keep" });
  await engine.update({ table, id, changes: rows.decodeChanges(table, cells) });
}

async function storeOperation(engine: Engine, operation: CrudEntry): Promise<void> {
  const { op, id, op_data: cells = {} } = operation;
  const table = findTable(operation.table);
  switch (op) {
    case "PUT":
      await insertOrUpdate({ engine, table, id, cells });
      return;
    case "PATCH":
      await engine.update({ table, id, changes: rows.decodeChanges(table, cells) });
      return;
    case "DELETE":
      await engine.delete({ table, where: { id } });
  }
}

function toPermanentError(error: unknown): PermanentDatabaseError {
  if (error instanceof PermanentDatabaseError) return error;
  const message = error instanceof Error ? error.message : String(error);
  const isInvalid = error instanceof InvalidDataError || error instanceof SyntaxError;
  return new PermanentDatabaseError(isInvalid ? "INVALID_DATA" : "UNCLASSIFIED_ERROR", message);
}

async function storeTransaction(engine: Engine, { crud }: CrudTransaction): Promise<void> {
  await engine.transaction(async (transaction) => {
    for (const [index, operation] of crud.entries()) {
      try {
        await storeOperation(transaction, operation);
      } catch (error) {
        if (error instanceof TemporaryDatabaseError) throw error;
        throw new RejectedOperation(toPermanentError(error), index);
      }
    }
  });
}

type RejectParams = {
  readonly engine: Engine;
  readonly transaction: CrudTransaction;
  readonly error: unknown;
};

async function rejectTransaction(params: RejectParams): Promise<TransactionResult> {
  const { engine, transaction, error } = params;
  const { code, message } = error instanceof RejectedOperation ? error : toPermanentError(error);
  const id = crypto.randomUUID();
  console.warn("rejected a transaction:", { id, code, operations: transaction.crud.length });
  const rejected = {
    id,
    error_code: code,
    message,
    operations: JSON.stringify(transaction.crud),
    rejected_at: new Date().toISOString(),
  };
  await engine.write({ table: "rejected_writes", rows: [rejected], existing: "keep" });
  return {
    status: "fatal_error",
    requires_client_handling: false,
    message,
    failed_operation: {
      error_code: code,
      message,
      ...(error instanceof RejectedOperation ? { operation_index: error.index } : {}),
    },
  };
}

async function settleTransaction(
  engine: Engine,
  transaction: CrudTransaction,
): Promise<TransactionResult> {
  try {
    await storeTransaction(engine, transaction);
    return { status: "success" };
  } catch (error) {
    if (error instanceof TemporaryDatabaseError) {
      return { status: "retryable_error", message: error.message };
    }
    return rejectTransaction({ engine, transaction, error });
  }
}

export async function storeTransactions(
  engine: Engine,
  transactions: readonly CrudTransaction[],
): Promise<TransactionResult[]> {
  const results: TransactionResult[] = [];
  for (const transaction of transactions) {
    const result = await settleTransaction(engine, transaction);
    results.push(result);
    if (result.status !== "success") break;
  }
  const missing = transactions.length - results.length;
  return [
    ...results,
    ...Array.from({ length: missing }, () => ({ status: "not_attempted" as const })),
  ];
}
