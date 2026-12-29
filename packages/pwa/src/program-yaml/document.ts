import type { RepRange } from "@sabi/core/models/program";

export type ExerciseDocument = {
  readonly exercise: string;
  readonly variant: string | null;
  readonly reps: RepRange;
  readonly load: number | null;
  readonly progression: string | null;
};

export type BlockDocument = {
  readonly sets: number;
  readonly rest_seconds: number;
  readonly exercises: readonly ExerciseDocument[];
};

export type SessionDocument = { readonly name: string; readonly blocks: readonly BlockDocument[] };

export type ProgramDocument = {
  readonly name: string;
  readonly notes: string | null;
  readonly sessions: readonly SessionDocument[];
};
