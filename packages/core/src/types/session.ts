import Type, { type Static } from "typebox";

import { id, name, optionalId, optionalTimestamp, timestamp } from "./fields.ts";
import { blockSchema } from "./program.ts";

export const sessionSchema = Type.Object({
  id,
  name,
  program_id: optionalId,
  planned_session_id: optionalId,
  started_at: timestamp,
  ended_at: optionalTimestamp,
  blocks: Type.Array(blockSchema),
});

export type Session = Static<typeof sessionSchema>;
