import type { Performance } from "../src/training/performance.ts";
import { performanceKey } from "../src/training/performance.ts";
import { startSession, type StartedSession } from "../src/training/start-session.ts";
import { CREATED_AT, doubleProgression, sequentialIds, upperLower } from "./program-fixture.ts";

export function startUpper(benchReps: number | null): StartedSession {
  const [upper] = upperLower.sessions;
  if (!upper) throw new Error("missing fixture session");
  const performances = new Map<string, Performance>();
  if (benchReps !== null) {
    performances.set(performanceKey("bench", "bench-barbell"), { load: 60, reps: benchReps });
  }
  return startSession({
    program: upperLower,
    planned: upper,
    performances,
    progressions: [doubleProgression],
    newId: sequentialIds(),
    startedAt: CREATED_AT,
  });
}
