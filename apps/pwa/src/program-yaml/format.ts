import { yaml } from "@sabi/core/io/yaml";
import { name } from "@sabi/core/types/fields";
import type { RepRange } from "@sabi/core/types/program";
import Type, { type Static } from "typebox";
import { Value } from "typebox/value";

import type { BlockDocument, ExerciseDocument, ProgramDocument } from "./document.ts";

const REPS_PATTERN = /^(\d+)(?:\s*-\s*(\d+))?$/;
const DEFAULT_REST_SECONDS = 120;
const ONLY_KNOWN_FIELDS = { additionalProperties: false };

function toRepRange(reps: number | string): RepRange {
  const [, ...groups] = REPS_PATTERN.exec(String(reps)) ?? [];
  const bounds = groups.filter((group) => group !== undefined);
  return { min: Number(bounds[0]), max: Number(bounds.at(-1)) };
}

function formatReps({ min, max }: RepRange): number | string {
  return min === max ? min : `${min}-${max}`;
}

const repsText = Type.Refine(
  Type.Union([Type.Integer(), Type.String()]),
  (reps) => toRepRange(reps).min >= 1,
  () => "reps_format",
);

const exerciseFields = {
  exercise: name,
  variant: Type.Optional(name),
  reps: Type.Refine(
    repsText,
    (reps) => !(toRepRange(reps).min > toRepRange(reps).max),
    () => "reps_order",
  ),
  load: Type.Optional(Type.Number({ minimum: 0 })),
  progression: Type.Optional(name),
};
const exerciseSchema = Type.Object(exerciseFields, ONLY_KNOWN_FIELDS);

const roundFields = {
  sets: Type.Integer({ minimum: 1 }),
  rest: Type.Optional(Type.Integer({ minimum: 0 })),
};
const singleBlockSchema = Type.Object({ ...roundFields, ...exerciseFields }, ONLY_KNOWN_FIELDS);
const multiBlockSchema = Type.Object(
  {
    ...roundFields,
    exercises: Type.Refine(
      Type.Array(exerciseSchema),
      (exercises) => !Array.isArray(exercises) || exercises.length >= 2,
      () => "too_few_exercises",
    ),
  },
  ONLY_KNOWN_FIELDS,
);

type ExerciseYaml = Static<typeof exerciseSchema>;
type BlockYaml = Static<typeof singleBlockSchema> | Static<typeof multiBlockSchema>;

const hasExercises = Type.Object({ exercises: Type.Unknown() });
const lacksExercises = Type.Object({ exercises: Type.Optional(Type.Never()) });

const blockSchema = Type.Unsafe<BlockYaml>(
  Type.Intersect([
    Type.Dependent(hasExercises, Type.Unknown(), singleBlockSchema),
    Type.Dependent(lacksExercises, Type.Unknown(), multiBlockSchema),
  ]),
);

function trimOptional(text: string | undefined): string | null {
  return text === undefined ? null : text.trim();
}

type WithoutNulls<Value> = { [Key in keyof Value]: Exclude<Value[Key], null> };

function dropNulls<Value extends object>(value: Value): Partial<WithoutNulls<Value>> {
  const present = Object.entries(value).filter(([, field]) => field !== null);
  return Object.fromEntries(present) as Partial<WithoutNulls<Value>>;
}

function toExercise(yaml: ExerciseYaml): ExerciseDocument {
  return {
    exercise: yaml.exercise.trim(),
    variant: trimOptional(yaml.variant),
    reps: toRepRange(yaml.reps),
    load: yaml.load ?? null,
    progression: trimOptional(yaml.progression),
  };
}

function fromExercise(document: ExerciseDocument): ExerciseYaml {
  const { exercise, variant, reps, load, progression } = document;
  return {
    exercise,
    ...dropNulls({ variant }),
    reps: formatReps(reps),
    ...dropNulls({ load, progression }),
  };
}

function exercisesOf(yaml: BlockYaml): ExerciseYaml[] {
  return "exercises" in yaml ? yaml.exercises : [yaml];
}

function toBlock(yaml: BlockYaml): BlockDocument {
  return {
    sets: yaml.sets,
    rest_seconds: yaml.rest ?? DEFAULT_REST_SECONDS,
    exercises: exercisesOf(yaml).map(toExercise),
  };
}

function onlyItem<Item>(items: readonly Item[]): readonly Item[] {
  return items.length === 1 ? items : [];
}

function fromBlock(block: BlockDocument): BlockYaml {
  const rounds = { sets: block.sets, rest: block.rest_seconds };
  const exercises = block.exercises.map(fromExercise);
  const [single] = onlyItem(exercises);
  return single ? { ...single, ...rounds } : { ...rounds, exercises };
}

export const programYamlSchema = Type.Object(
  {
    name,
    notes: Type.Optional(Type.String({ minLength: 1 })),
    sessions: Type.Array(Type.Object({ name, blocks: Type.Array(blockSchema) }, ONLY_KNOWN_FIELDS)),
  },
  ONLY_KNOWN_FIELDS,
);

const yamlText = yaml(Type.Unknown());

export const programYaml = Type.Codec(Type.String())
  .Decode((text): ProgramDocument => {
    const program = Value.Parse(programYamlSchema, Value.Decode(yamlText, text));
    return {
      name: program.name.trim(),
      notes: program.notes ?? null,
      sessions: program.sessions.map((session) => ({
        name: session.name.trim(),
        blocks: session.blocks.map(toBlock),
      })),
    };
  })
  .Encode((program) =>
    Value.Encode(yamlText, {
      name: program.name,
      notes: program.notes ?? undefined,
      sessions: program.sessions.map((session) => ({
        name: session.name,
        blocks: session.blocks.map(fromBlock),
      })),
    }),
  );
