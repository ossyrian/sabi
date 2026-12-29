import Type, { type Static } from "typebox";

import { id, load, name, notes, optionalId, timestamp } from "./fields.ts";

export const repRangeSchema = Type.Refine(
  Type.Object({ min: Type.Integer({ minimum: 1 }), max: Type.Integer({ minimum: 1 }) }),
  (reps) => reps.min <= reps.max,
  () => "must have the lowest reps first",
);

const prescriptionSchema = Type.Object({
  exercise_id: id,
  variant_id: optionalId,
  reps: repRangeSchema,
  load,
  progression_id: optionalId,
});

export const blockSchema = Type.Object({
  id,
  sets: Type.Integer({ minimum: 1 }),
  rest_seconds: Type.Integer({ minimum: 0 }),
  exercises: Type.Array(prescriptionSchema, { minItems: 1 }),
});

const plannedSessionSchema = Type.Object({ id, name, blocks: Type.Array(blockSchema) });

export const programSchema = Type.Object({
  id,
  name,
  notes,
  sessions: Type.Array(plannedSessionSchema),
  created_at: timestamp,
});

export type RepRange = Static<typeof repRangeSchema>;
export type Prescription = Static<typeof prescriptionSchema>;
export type Block = Static<typeof blockSchema>;
export type PlannedSession = Static<typeof plannedSessionSchema>;
export type Program = Static<typeof programSchema>;
