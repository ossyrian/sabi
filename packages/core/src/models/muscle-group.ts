import Type, { type Static } from "typebox";

import { Id, Name, Timestamp } from "./fields.ts";

export const MuscleGroupModel = Type.Object({ id: Id, name: Name, created_at: Timestamp });

export type MuscleGroup = Static<typeof MuscleGroupModel>;
