import Type, { type Static } from "typebox";

import { Id, Name, OptionalId, OptionalTimestamp, Timestamp } from "./fields.ts";
import { BlockModel } from "./program.ts";

export const SessionModel = Type.Object({
  id: Id,
  name: Name,
  program_id: OptionalId,
  planned_session_id: OptionalId,
  started_at: Timestamp,
  ended_at: OptionalTimestamp,
  blocks: Type.Array(BlockModel),
});

export type Session = Static<typeof SessionModel>;
