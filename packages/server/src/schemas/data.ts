import Type, { type Static } from "typebox";

const ChangeSchema = Type.Object({
  id: Type.String(),
  op: Type.Union([Type.Literal("PUT"), Type.Literal("PATCH"), Type.Literal("DELETE")]),
  table: Type.String(),
  transaction_id: Type.Optional(Type.Integer()),
  op_data: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
});

const TransactionSchema = Type.Object({
  crud: Type.Array(ChangeSchema),
  transaction_id: Type.Optional(Type.Integer()),
});

export const DataRequest = Type.Object({
  transactions: Type.Array(TransactionSchema, { minItems: 1, maxItems: 50 }),
});

const TransactionResultSchema = Type.Union([
  Type.Object({ status: Type.Literal("success") }),
  Type.Object({ status: Type.Literal("not_attempted") }),
  Type.Object({
    status: Type.Literal("retryable_error"),
    message: Type.Optional(Type.String()),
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

export const DataResponse = Type.Object({
  results: Type.Array(TransactionResultSchema),
});

export type Change = Static<typeof ChangeSchema>;
export type Transaction = Static<typeof TransactionSchema>;
export type TransactionResult = Static<typeof TransactionResultSchema>;
