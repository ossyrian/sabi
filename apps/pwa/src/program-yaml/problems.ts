import { Value } from "typebox/value";
import { isNode, LineCounter, parseDocument, type Document, type Node } from "yaml";

import type { ExerciseDocument } from "./document.ts";
import { programYamlSchema } from "./format.ts";

const REFINEMENT_CODES = ["reps_format", "reps_order", "too_few_exercises"] as const;
const REPEATS_ITS_PARTS = new Set(["boolean", "if", "allOf"]);

type Path = readonly string[];

type PlacedProblem = {
  readonly code: "missing" | "unknown_field" | "invalid" | (typeof REFINEMENT_CODES)[number];
  readonly path: Path;
};

export type ProgramYamlProblem = {
  readonly code: PlacedProblem["code"] | "syntax";
  readonly line: number;
  readonly field: string;
  readonly detail: string;
};

type YamlSource = { readonly document: Document.Parsed; readonly lines: LineCounter };

function readSource(text: string): YamlSource {
  const lines = new LineCounter();
  return { document: parseDocument(text, { lineCounter: lines, prettyErrors: false }), lines };
}

function nodeAt(document: Document.Parsed, path: Path): unknown {
  return path.length === 0 ? document.contents : document.getIn(path, true);
}

function startOf(node: Node): number[] {
  return (node.range ?? []).slice(0, 1);
}

function linesOf({ document, lines }: YamlSource, path: Path): number[] {
  const node = nodeAt(document, path);
  return isNode(node) ? startOf(node).map((offset) => lines.linePos(offset).line) : [];
}

function lineAt(source: YamlSource, path: Path): number {
  const ancestors = path.map((_, index) => path.slice(0, index));
  const [line = 1] = [path, ...ancestors.toReversed()].flatMap((place) => linesOf(source, place));
  return line;
}

type ValidationError = ReturnType<typeof Value.Errors>[number];

function toPath(error: ValidationError): Path {
  return error.instancePath.split("/").slice(1);
}

function placeInvalid(error: ValidationError): PlacedProblem[] {
  const code = REFINEMENT_CODES.find((candidate) => candidate === error.message) ?? "invalid";
  return [{ code, path: toPath(error) }];
}

function placeUnknown(error: ValidationError): PlacedProblem[] {
  return error.keyword === "additionalProperties"
    ? error.params.additionalProperties.map((field) => ({
        code: "unknown_field",
        path: [...toPath(error), field],
      }))
    : placeInvalid(error);
}

function placeMissing(error: ValidationError): PlacedProblem[] {
  return error.keyword === "required"
    ? error.params.requiredProperties.map((field) => ({
        code: "missing",
        path: [...toPath(error), field],
      }))
    : placeUnknown(error);
}

export function findProgramYamlProblems(text: string): ProgramYamlProblem[] {
  const source = readSource(text);
  const { document, lines } = source;
  if (document.errors.length > 0) {
    return document.errors.map(({ pos, message }) => ({
      code: "syntax",
      line: lines.linePos(pos[0]).line,
      field: "",
      detail: message,
    }));
  }
  const problems = Value.Errors(programYamlSchema, document.toJS())
    .filter(({ keyword }) => !REPEATS_ITS_PARTS.has(keyword))
    .flatMap(placeMissing);
  const firstByPath = new Map(
    problems.toReversed().map((problem) => [problem.path.join("/"), problem]),
  );
  return [...firstByPath.values()].toReversed().map(({ code, path }) => ({
    code,
    line: lineAt(source, path),
    field: path.at(-1) ?? "",
    detail: "",
  }));
}

export type ExercisePosition = {
  readonly session: number;
  readonly block: number;
  readonly exercise: number;
};

export type FindExerciseLineParams = {
  readonly text: string;
  readonly position: ExercisePosition;
  readonly field: keyof ExerciseDocument;
};

export function findExerciseLine(params: FindExerciseLineParams): number {
  const { text, position, field } = params;
  const source = readSource(text);
  const block = ["sessions", String(position.session), "blocks", String(position.block)];
  const isMulti = source.document.hasIn([...block, "exercises"]);
  const exercise = isMulti ? [...block, "exercises", String(position.exercise)] : block;
  return lineAt(source, [...exercise, field]);
}
