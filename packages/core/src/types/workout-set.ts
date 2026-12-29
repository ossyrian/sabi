import Type, { type Static } from "typebox";

import { id, load, optionalId, optionalTimestamp } from "./fields.ts";

const setEntrySchema = Type.Object({
  exercise_id: id,
  variant_id: optionalId,
  load,
  reps: Type.Union([Type.Integer({ minimum: 0 }), Type.Null()]),
});

export type SetEntry = Static<typeof setEntrySchema>;

const sharedColumns = Type.Object({
  id,
  session_id: id,
  block_id: id,
  position: Type.Integer({ minimum: 0 }),
  completed_at: optionalTimestamp,
});

export const setColumnsSchema = Type.Object({
  ...sharedColumns.properties,
  type: Type.Union([Type.Literal("single"), Type.Literal("multi")]),
  entries: Type.Array(setEntrySchema, { minItems: 1 }),
});

export const workoutSetSchema = Type.Union([
  Type.Object({
    ...sharedColumns.properties,
    type: Type.Literal("single"),
    entries: Type.Unsafe<[SetEntry]>(Type.Array(setEntrySchema, { minItems: 1, maxItems: 1 })),
  }),
  Type.Object({
    ...sharedColumns.properties,
    type: Type.Literal("multi"),
    entries: Type.Unsafe<[SetEntry, SetEntry, ...SetEntry[]]>(
      Type.Array(setEntrySchema, { minItems: 2 }),
    ),
  }),
]);

export type WorkoutSet = Static<typeof workoutSetSchema>;
