import type {
  Block,
  Exercise,
  ExerciseDocument,
  ExercisePosition,
  PlannedSession,
  Prescription,
  Program,
  ProgramDocument,
  Progression,
} from "@sabi/core";

import type { IdGenerator } from "./id-generator.ts";

export type Library = {
  readonly exercises: readonly Exercise[];
  readonly progressions: readonly Progression[];
};

function nameExercise(prescription: Prescription, library: Library): ExerciseDocument {
  const exercise = library.exercises.find(({ id }) => id === prescription.exercise_id);
  const variant = exercise?.variants.find(({ id }) => id === prescription.variant_id);
  const progression = library.progressions.find(({ id }) => id === prescription.progression_id);
  return {
    exercise: exercise?.name ?? prescription.exercise_id,
    variant: variant?.name ?? null,
    reps: prescription.reps,
    load: prescription.load,
    progression: progression?.name ?? null,
  };
}

export function nameProgram(program: Program, library: Library): ProgramDocument {
  return {
    name: program.name,
    notes: program.notes,
    sessions: program.sessions.map((session) => ({
      name: session.name,
      blocks: session.blocks.map((block) => ({
        sets: block.sets,
        rest_seconds: block.rest_seconds,
        exercises: block.exercises.map((exercise) => nameExercise(exercise, library)),
      })),
    })),
  };
}

function matchesName(name: string): (item: { readonly name: string }) => boolean {
  const wanted = name.trim().toLowerCase();
  return (item) => item.name.toLowerCase() === wanted;
}

type NameResolverParams = {
  readonly library: Library;
  readonly newId: IdGenerator;
  readonly createdAt: string;
};

class NameResolver {
  readonly #exercises: Exercise[];
  readonly #progressions: readonly Progression[];
  readonly #changedIds = new Set<string>();
  readonly #newId: IdGenerator;
  readonly #createdAt: string;

  constructor(params: NameResolverParams) {
    const { library, newId, createdAt } = params;
    this.#exercises = library.exercises.toSorted(
      (left, right) => Number(left.archived_at !== null) - Number(right.archived_at !== null),
    );
    this.#progressions = library.progressions;
    this.#newId = newId;
    this.#createdAt = createdAt;
  }

  get changedExercises(): Exercise[] {
    return this.#exercises.filter(({ id }) => this.#changedIds.has(id));
  }

  resolve(line: ExerciseDocument): Pick<Prescription, "exercise_id" | "variant_id"> {
    const exercise = this.#findOrCreateExercise(line.exercise);
    return {
      exercise_id: exercise.id,
      variant_id: line.variant ? this.#findOrCreateVariant(exercise, line.variant) : null,
    };
  }

  findProgression(name: string): string | null {
    return this.#progressions.find(matchesName(name))?.id ?? null;
  }

  #findOrCreateExercise(name: string): Exercise {
    const existing = this.#exercises.find(matchesName(name));
    if (existing) return existing;
    const exercise: Exercise = {
      id: this.#newId(),
      name,
      notes: null,
      variants: [],
      muscle_groups: [],
      created_at: this.#createdAt,
      archived_at: null,
    };
    this.#exercises.push(exercise);
    this.#changedIds.add(exercise.id);
    return exercise;
  }

  #findOrCreateVariant(exercise: Exercise, name: string): string {
    const existing = exercise.variants.find(matchesName(name));
    if (existing) return existing.id;
    const variant = { id: this.#newId(), name };
    const index = this.#exercises.indexOf(exercise);
    this.#exercises[index] = { ...exercise, variants: [...exercise.variants, variant] };
    this.#changedIds.add(exercise.id);
    return variant.id;
  }
}

export type UnknownProgression = { readonly name: string; readonly position: ExercisePosition };

export type ResolveProgramParams = {
  readonly document: ProgramDocument;
  readonly library: Library;
  readonly program: Program;
  readonly newId: IdGenerator;
  readonly createdAt: string;
};

export type ResolveProgramResult =
  | {
      readonly ok: true;
      readonly program: Program;
      readonly changedExercises: readonly Exercise[];
    }
  | { readonly ok: false; readonly unknownProgressions: readonly UnknownProgression[] };

export function resolveProgram(params: ResolveProgramParams): ResolveProgramResult {
  const { document, library, program, newId, createdAt } = params;
  const names = new NameResolver({ library, newId, createdAt });
  const unknownProgressions: UnknownProgression[] = [];

  const sessions = document.sessions.map((session, sessionIndex): PlannedSession => {
    const previous = program.sessions.find(matchesName(session.name));
    const blocks = session.blocks.map((block, blockIndex): Block => {
      const exercises = block.exercises.map((line, exerciseIndex): Prescription => {
        const progressionId = line.progression ? names.findProgression(line.progression) : null;
        if (line.progression && !progressionId) {
          const position = { session: sessionIndex, block: blockIndex, exercise: exerciseIndex };
          unknownProgressions.push({ name: line.progression, position });
        }
        const { reps, load } = line;
        return { ...names.resolve(line), reps, load, progression_id: progressionId };
      });
      const { sets, rest_seconds } = block;
      return { id: previous?.blocks[blockIndex]?.id ?? newId(), sets, rest_seconds, exercises };
    });
    return { id: previous?.id ?? newId(), name: session.name, blocks };
  });

  if (unknownProgressions.length > 0) return { ok: false, unknownProgressions };
  const { name, notes } = document;
  return {
    ok: true,
    program: { ...program, name, notes, sessions },
    changedExercises: names.changedExercises,
  };
}
