import Type, { type Static } from "typebox";

import { id, name, timestamp } from "./fields.ts";

export const muscleGroupSchema = Type.Object({ id, name, created_at: timestamp });

export type MuscleGroup = Static<typeof muscleGroupSchema>;
