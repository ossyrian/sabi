import Type, { type Static } from "typebox";

import { id, name, notes, optionalTimestamp, timestamp } from "./fields.ts";

const variantSchema = Type.Object({ id, name });

const muscleGroupLinkSchema = Type.Union([
  Type.Object({ type: Type.Literal("primary"), muscle_group_id: id }),
  Type.Object({ type: Type.Literal("secondary"), muscle_group_id: id }),
]);

export const exerciseSchema = Type.Object({
  id,
  name,
  notes,
  variants: Type.Array(variantSchema),
  muscle_groups: Type.Array(muscleGroupLinkSchema),
  created_at: timestamp,
  archived_at: optionalTimestamp,
});

export type Variant = Static<typeof variantSchema>;
export type MuscleGroupLink = Static<typeof muscleGroupLinkSchema>;
export type Exercise = Static<typeof exerciseSchema>;
