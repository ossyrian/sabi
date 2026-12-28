import Type, { type Static } from "typebox";

import { id, timestamp } from "./fields.ts";

export const rejectedWriteSchema = Type.Object({
  id,
  error_code: Type.String({ minLength: 1 }),
  message: Type.String({ minLength: 1 }),
  operations: Type.String({ minLength: 1 }),
  rejected_at: timestamp,
});

export type RejectedWrite = Static<typeof rejectedWriteSchema>;
