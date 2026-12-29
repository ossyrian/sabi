import type { CrudEntry, CrudTransaction, TransactionResult } from "@sabi/core/api/schemas/data";
import { explainError } from "@sabi/core/errors/explain-error";
import { jsonFields } from "@sabi/core/io/json";
import { exerciseSchema } from "@sabi/core/types/exercise";
import { muscleGroupSchema } from "@sabi/core/types/muscle-group";
import { programSchema } from "@sabi/core/types/program";
import { progressionSchema } from "@sabi/core/types/progression";
import { rejectedWriteSchema } from "@sabi/core/types/rejected-write";
import { sessionSchema } from "@sabi/core/types/session";
import { tableNameSchema, type TableName } from "@sabi/core/types/snapshot";
import { setColumnsSchema, workoutSetSchema } from "@sabi/core/types/workout-set";
import type { PostgresEngine } from "@sabi/core/postgres";
import * as tables from "@sabi/core/postgres/tables";
import { DrizzleQueryError, eq } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import Type from "typebox";
import { DecodeUnsafe, Value } from "typebox/value";

import {
  classifyPostgresError,
  type DatabaseFailure,
  type PermanentErrorCode,
} from "./postgres-errors.ts";

type RowTable = PgTable & { readonly id: PgColumn };

const TABLES: Readonly<Record<TableName, RowTable>> = {
  muscle_groups: tables.muscleGroups,
  exercises: tables.exercises,
  progressions: tables.progressions,
  programs: tables.programs,
  sessions: tables.sessions,
  sets: tables.sets,
  rejected_writes: tables.rejectedWrites,
};

const ONLY_KNOWN_COLUMNS = { additionalProperties: false };

const ROWS = {
  muscle_groups: jsonFields(muscleGroupSchema),
  exercises: jsonFields(exerciseSchema),
  progressions: jsonFields(progressionSchema),
  programs: jsonFields(programSchema),
  sessions: jsonFields(sessionSchema),
  sets: jsonFields(workoutSetSchema),
  rejected_writes: jsonFields(rejectedWriteSchema),
};

const CHANGES = {
  ...ROWS,
  sets: jsonFields(setColumnsSchema),
};

type Transact = PostgresEngine["transact"];
type Transaction = Parameters<Parameters<Transact>[0]>[0];

class RejectedOperation extends Error {
  readonly code: PermanentErrorCode;

  constructor(code: PermanentErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

function requireTableName(name: string): TableName {
  if (!Value.Check(tableNameSchema, name)) {
    throw new RejectedOperation("SCHEMA_MISMATCH", `unknown table: ${name}`);
  }
  return name;
}

function requireValid<Result>(read: () => Result): Result {
  try {
    return read();
  } catch (error) {
    throw new RejectedOperation("INVALID_DATA", explainError(error));
  }
}

type Row = Readonly<Record<string, unknown>>;

function readChanges({ table, id, op_data: cells }: CrudEntry): Row {
  const schema = Type.Partial(CHANGES[requireTableName(table)], ONLY_KNOWN_COLUMNS);
  return requireValid(() => {
    const changes = Value.Parse(schema, { ...cells, id });
    return DecodeUnsafe({}, schema, changes) as Row;
  });
}

function readRow({ table, id, op_data: cells }: CrudEntry): Row {
  const schema = ROWS[requireTableName(table)];
  return requireValid(() => Value.Decode(schema, { ...cells, id }));
}

type Statement = (transaction: Transaction, operation: CrudEntry) => PromiseLike<unknown>;

const STATEMENTS: Readonly<Record<CrudEntry["op"], Statement>> = {
  PUT: (transaction, operation) => {
    const table = TABLES[requireTableName(operation.table)];
    const changes = readChanges(operation);
    return transaction
      .insert(table)
      .values(readRow(operation))
      .onConflictDoUpdate({ target: table.id, set: changes });
  },
  PATCH: (transaction, operation) => {
    const table = TABLES[requireTableName(operation.table)];
    return transaction.update(table).set(readChanges(operation)).where(eq(table.id, operation.id));
  },
  DELETE: (transaction, operation) => {
    const table = TABLES[requireTableName(operation.table)];
    return transaction.delete(table).where(eq(table.id, operation.id));
  },
};

function isExpected(error: unknown): boolean {
  return error instanceof RejectedOperation || error instanceof DrizzleQueryError;
}

function rejectBug(error: unknown, { op, table, id }: CrudEntry): RejectedOperation {
  console.error("failed to run an operation:", { op, table, id, error });
  return new RejectedOperation("UNCLASSIFIED_ERROR", explainError(error));
}

function toRejection(error: unknown, operation: CrudEntry): unknown {
  return isExpected(error) ? error : rejectBug(error, operation);
}

async function runOperation(transaction: Transaction, operation: CrudEntry): Promise<void> {
  try {
    await STATEMENTS[operation.op](transaction, operation);
  } catch (error) {
    throw toRejection(error, operation);
  }
}

function classify(error: unknown): DatabaseFailure {
  return error instanceof RejectedOperation ? error : classifyPostgresError(error);
}

type FailedTransaction = {
  readonly transact: Transact;
  readonly transaction: CrudTransaction;
  readonly failure: DatabaseFailure;
  readonly index: number;
};

async function rejectTransaction(params: FailedTransaction): Promise<TransactionResult> {
  const { transact, transaction, failure, index } = params;
  const { code, message } = failure;
  const id = crypto.randomUUID();
  console.warn("rejected a transaction:", { id, code, operations: transaction.crud.length });
  await transact(async (database) =>
    database.insert(tables.rejectedWrites).values({
      id,
      error_code: code,
      message,
      operations: JSON.stringify(transaction.crud),
      rejected_at: new Date().toISOString(),
    }),
  );
  return {
    status: "fatal_error",
    requires_client_handling: false,
    message,
    failed_operation: { error_code: code, message, operation_index: index },
  };
}

async function settleFailure(params: FailedTransaction): Promise<TransactionResult> {
  const { code, message } = params.failure;
  return code === "TEMPORARY" ? { status: "retryable_error", message } : rejectTransaction(params);
}

async function settleTransaction(
  transact: Transact,
  transaction: CrudTransaction,
): Promise<TransactionResult> {
  let index = 0;
  try {
    await transact(async (database) => {
      for (const [at, operation] of transaction.crud.entries()) {
        index = at;
        await runOperation(database, operation);
      }
    });
    return { status: "success" };
  } catch (error) {
    return settleFailure({ transact, transaction, failure: classify(error), index });
  }
}

export async function storeTransactions(
  { transact }: Pick<PostgresEngine, "transact">,
  transactions: readonly CrudTransaction[],
): Promise<TransactionResult[]> {
  const results: TransactionResult[] = [];
  const settleNext = async (transaction: CrudTransaction): Promise<TransactionResult> =>
    results.every(({ status }) => status === "success")
      ? settleTransaction(transact, transaction)
      : { status: "not_attempted" };
  for (const transaction of transactions) {
    results.push(await settleNext(transaction));
  }
  return results;
}
