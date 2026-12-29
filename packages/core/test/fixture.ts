import type { Exercise } from "@sabi/core/types/exercise";
import type { PlannedSession, Program } from "@sabi/core/types/program";
import type { Progression } from "@sabi/core/types/progression";
import type { Snapshot } from "@sabi/core/types/snapshot";

export const CREATED_AT = "2026-01-05T09:00:00.000Z";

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

export const upper: PlannedSession = {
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
};

export const upperLower: Program = {
  id: "upper-lower",
  name: "Upper/Lower",
  notes: null,
  sessions: [upper],
  created_at: CREATED_AT,
};

export const snapshot: Snapshot = {
  rejected_writes: [
    {
      id: "rejected",
      error_code: "INVALID_DATA",
      message: "/name must match",
      operations: '[{"op":"DELETE","table":"sets","id":"x"}]',
      rejected_at: CREATED_AT,
    },
  ],
  muscle_groups: [{ id: "neck", name: "Neck", created_at: CREATED_AT }],
  exercises: [benchPress, row],
  progressions: [doubleProgression],
  programs: [upperLower],
  sessions: [
    {
      id: "logged",
      name: "Upper",
      program_id: "upper-lower",
      planned_session_id: "upper",
      started_at: CREATED_AT,
      ended_at: "2026-01-05T10:02:03.456Z",
      blocks: upper.blocks,
    },
  ],
  sets: [
    {
      id: "set-1",
      session_id: "logged",
      block_id: "upper-1",
      position: 0,
      type: "single",
      entries: [{ exercise_id: "bench", variant_id: "bench-barbell", load: 60, reps: 8 }],
      completed_at: CREATED_AT,
    },
    {
      id: "set-2",
      session_id: "logged",
      block_id: "upper-2",
      position: 0,
      type: "multi",
      entries: [
        { exercise_id: "bench", variant_id: null, load: null, reps: 10 },
        { exercise_id: "row", variant_id: null, load: 42.5, reps: 12 },
      ],
      completed_at: null,
    },
  ],
};
