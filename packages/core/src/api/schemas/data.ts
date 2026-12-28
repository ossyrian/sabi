import Type, { type Static } from "typebox";

export const MOST_TRANSACTIONS_PER_REQUEST = 50;

const crudEntrySchema = Type.Object({
  id: Type.String(),
  op: Type.Union([Type.Literal("PUT"), Type.Literal("PATCH"), Type.Literal("DELETE")]),
  table: Type.String(),
  transaction_id: Type.Optional(Type.Integer()),
  op_data: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
});

const crudTransactionSchema = Type.Object({
  crud: Type.Array(crudEntrySchema),
  transaction_id: Type.Optional(Type.Integer()),
});

export const transactionBatchSchema = Type.Object({
  transactions: Type.Array(crudTransactionSchema, {
    minItems: 1,
    maxItems: MOST_TRANSACTIONS_PER_REQUEST,
  }),
});

const transactionResultSchema = Type.Union([
  Type.Object({ status: Type.Literal("success") }),
  Type.Object({ status: Type.Literal("not_attempted") }),
  Type.Object({
    status: Type.Literal("retryable_error"),
    message: Type.Optional(Type.String()),
    retry_after_ms: Type.Optional(Type.Integer()),
  }),
  Type.Object({
    status: Type.Literal("fatal_error"),
    requires_client_handling: Type.Boolean(),
    message: Type.Optional(Type.String()),
    failed_operation: Type.Object({
      error_code: Type.String(),
      message: Type.Optional(Type.String()),
      operation_index: Type.Optional(Type.Integer({ minimum: 0 })),
    }),
  }),
]);

export const transactionBatchResponseSchema = Type.Object({
  results: Type.Array(transactionResultSchema),
});

export type CrudEntry = Static<typeof crudEntrySchema>;
export type CrudTransaction = Static<typeof crudTransactionSchema>;
export type TransactionResult = Static<typeof transactionResultSchema>;
export type TransactionBatchResponse = Static<typeof transactionBatchResponseSchema>;
