import Type, { type Static } from "typebox";

import { Id, Load, Name, Notes, OptionalId, Timestamp } from "./fields.ts";

export const RepRangeModel = Type.Refine(
  Type.Object({ min: Type.Integer({ minimum: 1 }), max: Type.Integer({ minimum: 1 }) }),
  (reps) => reps.min <= reps.max,
  () => "must have the lowest reps first",
);

const PrescriptionModel = Type.Object({
  exercise_id: Id,
  variant_id: OptionalId,
  reps: RepRangeModel,
  load: Load,
  progression_id: OptionalId,
});

export const BlockModel = Type.Object({
  id: Id,
  sets: Type.Integer({ minimum: 1 }),
  rest_seconds: Type.Integer({ minimum: 0 }),
  exercises: Type.Array(PrescriptionModel, { minItems: 1 }),
});

const PlannedSessionModel = Type.Object({ id: Id, name: Name, blocks: Type.Array(BlockModel) });

export const ProgramModel = Type.Object({
  id: Id,
  name: Name,
  notes: Notes,
  sessions: Type.Array(PlannedSessionModel),
  created_at: Timestamp,
});

export type RepRange = Static<typeof RepRangeModel>;
export type Prescription = Static<typeof PrescriptionModel>;
export type Block = Static<typeof BlockModel>;
export type PlannedSession = Static<typeof PlannedSessionModel>;
export type Program = Static<typeof ProgramModel>;
