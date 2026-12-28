import Type, { type Static, type TSchema } from "typebox";
import { Value } from "typebox/value";
import { isNode, LineCounter, parseDocument, stringify, type Document } from "yaml";

import type {
  BlockDocument,
  ExerciseDocument,
  ProgramDocument,
} from "../../types/program-document.ts";
import type { RepRange } from "../../types/program.ts";
import type { Codec } from "../codec.ts";

const REPS_PATTERN = /^(\d+)(?:\s*-\s*(\d+))?$/;
const DEFAULT_REST_SECONDS = 120;
const ONLY_KNOWN_FIELDS = { additionalProperties: false };

const nameType = Type.String({ pattern: "\\S" });

const exerciseFields = {
  exercise: nameType,
  variant: Type.Optional(nameType),
  reps: Type.Union([Type.Integer(), Type.String()]),
  load: Type.Optional(Type.Number({ minimum: 0 })),
  progression: Type.Optional(nameType),
};
const exerciseYamlSchema = Type.Object(exerciseFields, ONLY_KNOWN_FIELDS);

const roundFields = {
  sets: Type.Integer({ minimum: 1 }),
  rest: Type.Optional(Type.Integer({ minimum: 0 })),
};
const singleBlockYamlSchema = Type.Object({ ...roundFields, ...exerciseFields }, ONLY_KNOWN_FIELDS);
const multiBlockYamlSchema = Type.Object(
  { ...roundFields, exercises: Type.Array(exerciseYamlSchema, { minItems: 2 }) },
  ONLY_KNOWN_FIELDS,
);

const programYamlSchema = Type.Object(
  {
    name: nameType,
    notes: Type.Optional(Type.String({ minLength: 1 })),
    sessions: Type.Array(
      Type.Object({ name: nameType, blocks: Type.Array(Type.Unknown()) }, ONLY_KNOWN_FIELDS),
    ),
  },
  ONLY_KNOWN_FIELDS,
);

type ExerciseYaml = Static<typeof exerciseYamlSchema>;
type Path = readonly (string | number)[];

type ProblemCode =
  | "syntax"
  | "missing"
  | "invalid"
  | "unknown_field"
  | "reps_format"
  | "reps_order"
  | "too_few_exercises";

export type ProgramYamlProblem = {
  readonly code: ProblemCode;
  readonly line: number;
  readonly field: string | null;
  readonly detail: string;
};

type PlacedProblem = Pick<ProgramYamlProblem, "code" | "detail"> & { readonly path: Path };

function marshalExercise(exercise: ExerciseDocument): Record<string, unknown> {
  const { min, max } = exercise.reps;
  return {
    exercise: exercise.exercise,
    variant: exercise.variant ?? undefined,
    reps: min === max ? min : `${min}-${max}`,
    load: exercise.load ?? undefined,
    progression: exercise.progression ?? undefined,
  };
}

function marshalBlock(block: BlockDocument): Record<string, unknown> {
  const rounds = { sets: block.sets, rest: block.rest_seconds };
  const exercises = block.exercises.map((exercise) => marshalExercise(exercise));
  return exercises.length === 1 ? { ...exercises[0], ...rounds } : { ...rounds, exercises };
}

function toPath(pointer: string): Path {
  return pointer
    .split("/")
    .slice(1)
    .map((part) => (/^\d+$/.test(part) ? Number(part) : part));
}

type FindMismatchesParams = {
  readonly schema: TSchema;
  readonly value: unknown;
  readonly path: Path;
};

function findMismatches(params: FindMismatchesParams): PlacedProblem[] {
  const { schema, value, path: parent } = params;
  const problems = Value.Errors(schema, value).flatMap((error): PlacedProblem[] => {
    const path = [...parent, ...toPath(error.instancePath)];
    if (error.keyword === "required") {
      return error.params.requiredProperties.map((field) => ({
        path: [...path, field],
        code: "missing",
        detail: "",
      }));
    }
    if (error.keyword === "additionalProperties") {
      return [
        { path, code: "unknown_field", detail: error.params.additionalProperties.join(", ") },
      ];
    }
    if (error.keyword === "boolean") return [];
    const code = error.keyword === "minItems" ? "too_few_exercises" : "invalid";
    return [{ path, code, detail: "" }];
  });
  const places = problems.map(({ path }) => path.join("/"));
  return problems.filter((_, index) => places.indexOf(places[index] ?? "") === index);
}

function readReps(value: number | string): RepRange | "reps_format" | "reps_order" {
  const [, first, last] = REPS_PATTERN.exec(String(value)) ?? [];
  const reps = { min: Number(first), max: Number(last ?? first) };
  if (!first || reps.min === 0) return "reps_format";
  return reps.min > reps.max ? "reps_order" : reps;
}

class BlockReader {
  readonly problems: PlacedProblem[] = [];

  readBlock(value: unknown, path: Path): BlockDocument[] {
    const isMulti = typeof value === "object" && value !== null && "exercises" in value;
    if (isMulti && Value.Check(multiBlockYamlSchema, value)) {
      const exercises = value.exercises.flatMap((line, index) =>
        this.#readExercise(line, [...path, "exercises", index]),
      );
      return [{ ...readRounds(value), exercises }];
    }
    if (!isMulti && Value.Check(singleBlockYamlSchema, value)) {
      return [{ ...readRounds(value), exercises: this.#readExercise(value, path) }];
    }
    const schema = isMulti ? multiBlockYamlSchema : singleBlockYamlSchema;
    this.problems.push(...findMismatches({ schema, value, path }));
    return [];
  }

  #readExercise(line: ExerciseYaml, path: Path): ExerciseDocument[] {
    const reps = readReps(line.reps);
    if (typeof reps === "string") {
      this.problems.push({ path: [...path, "reps"], code: reps, detail: String(line.reps) });
      return [];
    }
    return [
      {
        exercise: line.exercise.trim(),
        variant: line.variant?.trim() ?? null,
        reps,
        load: line.load ?? null,
        progression: line.progression?.trim() ?? null,
      },
    ];
  }
}

type Rounds = { readonly sets: number; readonly rest?: number };

function readRounds({ sets, rest }: Rounds): Pick<BlockDocument, "sets" | "rest_seconds"> {
  return { sets, rest_seconds: rest ?? DEFAULT_REST_SECONDS };
}

type ParsedYaml = { readonly document: Document.Parsed; readonly lines: LineCounter };

function parseYaml(text: string): ParsedYaml {
  const lines = new LineCounter();
  return { document: parseDocument(text, { lineCounter: lines, prettyErrors: false }), lines };
}

function lineAt({ document, lines }: ParsedYaml, path: Path): number {
  const node = path.length === 0 ? document.contents : document.getIn(path, true);
  if (isNode(node) && node.range) return lines.linePos(node.range[0]).line;
  return path.length === 0 ? 1 : lineAt({ document, lines }, path.slice(0, -1));
}

export const programYaml: Codec<ProgramDocument, string, ProgramYamlProblem> = {
  marshal: (program) =>
    stringify({
      name: program.name,
      notes: program.notes ?? undefined,
      sessions: program.sessions.map((session) => ({
        name: session.name,
        blocks: session.blocks.map((block) => marshalBlock(block)),
      })),
    }),

  unmarshal: (text) => {
    const parsed = parseYaml(text);
    const { document, lines } = parsed;
    if (document.errors.length > 0) {
      const problems = document.errors.map((error): ProgramYamlProblem => ({
        code: "syntax",
        line: lines.linePos(error.pos[0]).line,
        field: null,
        detail: error.message,
      }));
      return { ok: false, problems };
    }

    const locate = ({ path, code, detail }: PlacedProblem): ProgramYamlProblem => {
      const field = path.at(-1);
      return {
        code,
        line: lineAt(parsed, path),
        field: typeof field === "string" ? field : null,
        detail,
      };
    };

    const value: unknown = document.toJS();
    if (!Value.Check(programYamlSchema, value)) {
      const problems = findMismatches({ schema: programYamlSchema, value, path: [] });
      return { ok: false, problems: problems.map((problem) => locate(problem)) };
    }
    const reader = new BlockReader();
    const sessions = value.sessions.map((session, index) => ({
      name: session.name.trim(),
      blocks: session.blocks.flatMap((block, at) =>
        reader.readBlock(block, ["sessions", index, "blocks", at]),
      ),
    }));
    if (reader.problems.length > 0) {
      return { ok: false, problems: reader.problems.map((problem) => locate(problem)) };
    }
    return { ok: true, value: { name: value.name.trim(), notes: value.notes ?? null, sessions } };
  },
};

export type ExercisePosition = {
  readonly session: number;
  readonly block: number;
  readonly exercise: number;
};

export type FindExerciseLineParams = {
  readonly text: string;
  readonly position: ExercisePosition;
  readonly field: keyof ExerciseYaml;
};

export function findExerciseLine(params: FindExerciseLineParams): number {
  const { text, position, field } = params;
  const parsed = parseYaml(text);
  const block = ["sessions", position.session, "blocks", position.block];
  const isMulti = parsed.document.hasIn([...block, "exercises"]);
  const exercise = isMulti ? [...block, "exercises", position.exercise] : block;
  return lineAt(parsed, [...exercise, field]);
}
