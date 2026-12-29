import type { Exercise } from "@sabi/core/types/exercise";
import type { Block, PlannedSession, Prescription, Program } from "@sabi/core/types/program";
import type { Progression } from "@sabi/core/types/progression";

import type { ExerciseDocument, ProgramDocument } from "../program-yaml/document.ts";
import type { ExercisePosition } from "../program-yaml/problems.ts";
import type { IdGenerator } from "./id-generator.ts";

export type Library = {
  readonly exercises: readonly Exercise[];
  readonly progressions: readonly Progression[];
};

type Named = { readonly id: string; readonly name: string };

function nameOf(items: readonly Named[], id: string | null): string | null {
  const item = items.find((candidate) => candidate.id === id);
  return item ? item.name : null;
}

function nameExercise(prescription: Prescription, library: Library): ExerciseDocument {
  const { exercise_id: exerciseId, variant_id: variantId, reps, load } = prescription;
  const variants = library.exercises
    .filter(({ id }) => id === exerciseId)
    .flatMap((exercise) => exercise.variants);
  return {
    exercise: nameOf(library.exercises, exerciseId) ?? exerciseId,
    variant: nameOf(variants, variantId),
    reps,
    load,
    progression: nameOf(library.progressions, prescription.progression_id),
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

export type UnknownProgression = { readonly name: string; readonly position: ExercisePosition };

class NameResolver {
  readonly unknownProgressions: UnknownProgression[] = [];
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

  resolveProgression({ name, position }: UnknownProgression): string | null {
    const progression = this.#progressions.find(matchesName(name));
    if (!progression) {
      this.unknownProgressions.push({ name, position });
      return null;
    }
    return progression.id;
  }

  #findOrCreateExercise(name: string): Exercise {
    const existing = this.#exercises.find(matchesName(name));
    if (existing) {
      return existing;
    }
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
    if (existing) {
      return existing.id;
    }
    const variant = { id: this.#newId(), name };
    const index = this.#exercises.indexOf(exercise);
    this.#exercises[index] = { ...exercise, variants: [...exercise.variants, variant] };
    this.#changedIds.add(exercise.id);
    return variant.id;
  }
}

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

function keepId(previous: { readonly id: string } | undefined, newId: IdGenerator): string {
  return previous ? previous.id : newId();
}

export function resolveProgram(params: ResolveProgramParams): ResolveProgramResult {
  const { document, library, program, newId, createdAt } = params;
  const names = new NameResolver({ library, newId, createdAt });

  const sessions = document.sessions.map((session, sessionIndex): PlannedSession => {
    const previous = program.sessions.filter(matchesName(session.name)).slice(0, 1);
    const previousBlocks = previous.flatMap(({ blocks }) => blocks);
    const blocks = session.blocks.map((block, blockIndex): Block => {
      const exercises = block.exercises.map((line, exerciseIndex): Prescription => {
        const position = { session: sessionIndex, block: blockIndex, exercise: exerciseIndex };
        const { reps, load, progression } = line;
        const progressionId =
          progression === null ? null : names.resolveProgression({ name: progression, position });
        return { ...names.resolve(line), reps, load, progression_id: progressionId };
      });
      return { ...block, id: keepId(previousBlocks[blockIndex], newId), exercises };
    });
    return { id: keepId(previous[0], newId), name: session.name, blocks };
  });

  const { unknownProgressions, changedExercises } = names;
  const { name, notes } = document;
  return unknownProgressions.length > 0
    ? { ok: false, unknownProgressions }
    : { ok: true, program: { ...program, name, notes, sessions }, changedExercises };
}
