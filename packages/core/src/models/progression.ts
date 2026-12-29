import Type, { type Static } from "typebox";

import { Id, Name, Timestamp } from "./fields.ts";

export const ProgressionModel = Type.Object({
  id: Id,
  name: Name,
  expression: Type.String({ pattern: "\\S" }),
  created_at: Timestamp,
});

export type Progression = Static<typeof ProgressionModel>;
