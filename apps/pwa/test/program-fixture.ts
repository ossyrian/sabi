import type { Exercise, Program, Progression } from "@sabi/core";

import type { Library } from "../src/training/program-names.ts";

export const CREATED_AT = "2026-01-05T09:00:00.000Z";

export function sequentialIds(): () => string {
  const issued: string[] = [];
  return () => {
    issued.push("id");
    return `new-${issued.length}`;
  };
}

export const benchPress: Exercise = {
  id: "bench",
  name: "Bench Press",
  notes: null,
  variants: [
    { id: "bench-barbell", name: "Barbell" },
    { id: "bench-dumbbell", name: "Dumbbell" },
  ],
  muscle_groups: [
    { type: "primary", muscle_group_id: "chest" },
    { type: "secondary", muscle_group_id: "triceps" },
  ],
  created_at: CREATED_AT,
  archived_at: null,
};

export const row: Exercise = {
  id: "row",
  name: 'Row, "chest-supported"',
  notes: "Pull to the hip.\nPause at the top.",
  variants: [],
  muscle_groups: [],
  created_at: CREATED_AT,
  archived_at: null,
};

export const doubleProgression: Progression = {
  id: "double",
  name: "Double",
  expression: "reps >= reps_max ? load + 2.5 : load",
  created_at: CREATED_AT,
};

export const upperLower: Program = {
  id: "upper-lower",
  name: "Upper/Lower",
  notes: null,
  sessions: [
    {
      id: "upper",
      name: "Upper",
      blocks: [
        {
          id: "upper-1",
          sets: 3,
          rest_seconds: 180,
          exercises: [
            {
              exercise_id: "bench",
              variant_id: "bench-barbell",
              reps: { min: 5, max: 8 },
              load: 60,
              progression_id: "double",
            },
          ],
        },
        {
          id: "upper-2",
          sets: 2,
          rest_seconds: 90,
          exercises: [
            {
              exercise_id: "bench",
              variant_id: null,
              reps: { min: 10, max: 10 },
              load: null,
              progression_id: null,
            },
            {
              exercise_id: "row",
              variant_id: null,
              reps: { min: 8, max: 12 },
              load: 42.5,
              progression_id: null,
            },
          ],
        },
      ],
    },
  ],
  created_at: CREATED_AT,
};

export const library: Library = {
  exercises: [benchPress, row],
  progressions: [doubleProgression],
};
