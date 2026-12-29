import type { PlannedSession, Program } from "@sabi/core/types/program";
import type { Progression } from "@sabi/core/types/progression";
import type { Session } from "@sabi/core/types/session";
import type { WorkoutSet } from "@sabi/core/types/workout-set";

import type { IdGenerator } from "./id-generator.ts";
import { performanceKey, suggestLoad, type Performance } from "./performance.ts";
import { createSets } from "./sets.ts";

export type StartSessionParams = {
  readonly program: Program;
  readonly planned: PlannedSession;
  readonly performances: ReadonlyMap<string, Performance>;
  readonly progressions: readonly Progression[];
  readonly newId: IdGenerator;
  readonly startedAt: string;
};

export type StartedSession = { readonly session: Session; readonly sets: readonly WorkoutSet[] };

export function startSession(params: StartSessionParams): StartedSession {
  const { program, planned, performances, progressions, newId, startedAt } = params;
  const sessionId = newId();
  const blocks = planned.blocks.map((block) => ({
    ...block,
    id: newId(),
    exercises: block.exercises.map((prescription) => {
      const key = performanceKey(prescription.exercise_id, prescription.variant_id);
      const performance = performances.get(key) ?? null;
      return { ...prescription, load: suggestLoad({ prescription, performance, progressions }) };
    }),
  }));
  const session: Session = {
    id: sessionId,
    name: planned.name,
    program_id: program.id,
    planned_session_id: planned.id,
    started_at: startedAt,
    ended_at: null,
    blocks,
  };
  return { session, sets: blocks.flatMap((block) => createSets({ sessionId, block, newId })) };
}
