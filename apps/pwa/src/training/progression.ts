import { toError } from "@sabi/core/errors/explain-error";
import jsep from "jsep";

export type ProgressionVariables = {
  readonly load: number;
  readonly reps: number;
  readonly reps_min: number;
  readonly reps_max: number;
};

export type LoadCalculator = (variables: ProgressionVariables) => number | null;

type ProblemCode =
  | "syntax"
  | "unknown_name"
  | "unknown_function"
  | "unknown_operator"
  | "needs_two_values"
  | "unsupported";

export type ProgressionProblem = {
  readonly code: ProblemCode;
  readonly detail: string;
};

export type CompileProgressionResult =
  | { readonly ok: true; readonly nextLoad: LoadCalculator }
  | { readonly ok: false; readonly problem: ProgressionProblem };

type Evaluator = (variables: ProgressionVariables) => number;
type BinaryOperator = (left: number, right: number) => number;

const VARIABLE_NAMES = ["load", "reps", "reps_min", "reps_max"] as const;

class ProgressionError extends Error {
  readonly problem: ProgressionProblem;

  constructor(code: ProblemCode, detail: string) {
    super(`${code}: ${detail}`);
    this.problem = { code, detail };
  }
}

const BINARY_OPERATORS: ReadonlyMap<string, BinaryOperator> = new Map([
  ["+", (left, right) => left + right],
  ["-", (left, right) => left - right],
  ["*", (left, right) => left * right],
  ["/", (left, right) => left / right],
  [">", (left, right) => Number(left > right)],
  [">=", (left, right) => Number(left >= right)],
  ["<", (left, right) => Number(left < right)],
  ["<=", (left, right) => Number(left <= right)],
  ["==", (left, right) => Number(left === right)],
  ["!=", (left, right) => Number(left !== right)],
  ["&&", (left, right) => Number(left !== 0 && right !== 0)],
  ["||", (left, right) => Number(left !== 0 || right !== 0)],
]);

const FUNCTIONS: ReadonlyMap<string, BinaryOperator> = new Map([
  ["min", (left, right) => Math.min(left, right)],
  ["max", (left, right) => Math.max(left, right)],
  ["round", (value, step) => Math.round(value / step) * step],
]);

function compileVariable(name: string): Evaluator {
  const variable = VARIABLE_NAMES.find((candidate) => candidate === name);
  if (!variable) {
    throw new ProgressionError("unknown_name", name);
  }
  return (variables) => variables[variable];
}

type Operands = [jsep.Expression, jsep.Expression];

function isPair(nodes: readonly jsep.Expression[]): nodes is Operands {
  return nodes.length === 2;
}

function compileOperation(apply: BinaryOperator, operands: Operands): Evaluator {
  const [first, second] = operands;
  const [left, right] = [compileNode(first), compileNode(second)];
  return (variables) => apply(left(variables), right(variables));
}

function calleeName(call: jsep.CallExpression): string {
  const callee = call.callee as jsep.CoreExpression;
  return callee.type === "Identifier" ? callee.name : "";
}

function requireFunction(name: string): BinaryOperator {
  const apply = FUNCTIONS.get(name);
  if (!apply) {
    throw new ProgressionError("unknown_function", name);
  }
  return apply;
}

function compileCall(call: jsep.CallExpression): Evaluator {
  const name = calleeName(call);
  const apply = requireFunction(name);
  if (!isPair(call.arguments)) {
    throw new ProgressionError("needs_two_values", name);
  }
  return compileOperation(apply, call.arguments);
}

function compileBinary(node: jsep.BinaryExpression): Evaluator {
  const apply = BINARY_OPERATORS.get(node.operator);
  if (!apply) {
    throw new ProgressionError("unknown_operator", node.operator);
  }
  return compileOperation(apply, [node.left, node.right]);
}

function compileLiteral({ value, raw }: jsep.Literal): Evaluator {
  if (typeof value !== "number") {
    throw new ProgressionError("unsupported", raw);
  }
  return () => value;
}

function compileCondition(node: jsep.ConditionalExpression): Evaluator {
  const test = compileNode(node.test);
  const consequent = compileNode(node.consequent);
  const alternate = compileNode(node.alternate);
  return (variables) => (test(variables) === 0 ? alternate(variables) : consequent(variables));
}

function compileNegation(node: jsep.UnaryExpression): Evaluator {
  if (node.operator !== "-") {
    throw new ProgressionError("unknown_operator", node.operator);
  }
  const argument = compileNode(node.argument);
  return (variables) => -argument(variables);
}

type NodeOf<Type> = Extract<jsep.CoreExpression, { type: Type }>;

type Compilers = {
  readonly [Type in jsep.CoreExpression["type"]]?: (node: NodeOf<Type>) => Evaluator;
};

const COMPILERS: Compilers = {
  Literal: compileLiteral,
  Identifier: ({ name }) => compileVariable(name),
  BinaryExpression: compileBinary,
  CallExpression: compileCall,
  ConditionalExpression: compileCondition,
  UnaryExpression: compileNegation,
};

const COMPILERS_BY_TYPE = new Map(Object.entries(COMPILERS));

function compileNode(node: jsep.Expression): Evaluator {
  const compile = COMPILERS_BY_TYPE.get(node.type);
  if (!compile) {
    throw new ProgressionError("unsupported", node.type);
  }
  return compile(node as never);
}

function toProblem(error: unknown): ProgressionProblem {
  return error instanceof ProgressionError
    ? error.problem
    : { code: "syntax", detail: toError(error).message };
}

function isLoad(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

export function compileProgression(expression: string): CompileProgressionResult {
  try {
    const evaluate = compileNode(jsep(expression));
    return {
      ok: true,
      nextLoad: (variables) => {
        const load = Math.round(evaluate(variables) * 100) / 100;
        return isLoad(load) ? load : null;
      },
    };
  } catch (error) {
    return { ok: false, problem: toProblem(error) };
  }
}
