import Type, { type Static } from "typebox";

import { Id, Load, OptionalId, OptionalTimestamp } from "./fields.ts";

export const SetEntryModel = Type.Object({
  exercise_id: Id,
  variant_id: OptionalId,
  load: Load,
  reps: Type.Union([Type.Integer({ minimum: 0 }), Type.Null()]),
});

export type SetEntry = Static<typeof SetEntryModel>;

const SharedFields = Type.Object({
  id: Id,
  session_id: Id,
  block_id: Id,
  position: Type.Integer({ minimum: 0 }),
  completed_at: OptionalTimestamp,
});

export const WorkoutSetModel = Type.Union([
  Type.Object({
    ...SharedFields.properties,
    type: Type.Literal("single"),
    entries: Type.Unsafe<[SetEntry]>(Type.Array(SetEntryModel, { minItems: 1, maxItems: 1 })),
  }),
  Type.Object({
    ...SharedFields.properties,
    type: Type.Literal("multi"),
    entries: Type.Unsafe<[SetEntry, SetEntry, ...SetEntry[]]>(
      Type.Array(SetEntryModel, { minItems: 2 }),
    ),
  }),
]);

export type WorkoutSet = Static<typeof WorkoutSetModel>;
