import Type, { type Static } from "typebox";

import { Id, Name, Notes, OptionalTimestamp, Timestamp } from "./fields.ts";

const VariantModel = Type.Object({ id: Id, name: Name });

const MuscleGroupLinkModel = Type.Union([
  Type.Object({ type: Type.Literal("primary"), muscle_group_id: Id }),
  Type.Object({ type: Type.Literal("secondary"), muscle_group_id: Id }),
]);

export const ExerciseModel = Type.Object({
  id: Id,
  name: Name,
  notes: Notes,
  variants: Type.Array(VariantModel),
  muscle_groups: Type.Array(MuscleGroupLinkModel),
  created_at: Timestamp,
  archived_at: OptionalTimestamp,
});

export type Variant = Static<typeof VariantModel>;
export type MuscleGroupLink = Static<typeof MuscleGroupLinkModel>;
export type Exercise = Static<typeof ExerciseModel>;
