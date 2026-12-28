import Type, { type Static } from "typebox";

import { id, name, timestamp } from "./fields.ts";

export const progressionSchema = Type.Object({
  id,
  name,
  expression: Type.String({ pattern: "\\S" }),
  created_at: timestamp,
});

export type Progression = Static<typeof progressionSchema>;
