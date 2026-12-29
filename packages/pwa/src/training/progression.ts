/**
 * A progression is a formula that gives the next load of an exercise, such as `reps >= reps_max ?
 * load + 2.5 : load`. This module is the compiler for these formulas.
 * @module
 */
import jsep from "jsep";

export type ProgressionVariables = {
  readonly load: number;
  readonly reps: number;
  readonly reps_min: number;
  readonly reps_max: number;
};

export type LoadCalculator = (variables: ProgressionVariables) => number | null;

export type ProgressionProblem =
  | { readonly code: "syntax"; readonly detail: string }
  | { readonly code: "unknown_name"; readonly name: string }
  | { readonly code: "unknown_function"; readonly name: string }
  | { readonly code: "unknown_operator"; readonly name: string }
  | { readonly code: "needs_two_values"; readonly name: string }
  | { readonly code: "unsupported" };

export type CompileProgressionResult =
  | { readonly ok: true; readonly nextLoad: LoadCalculator }
  | { readonly ok: false; readonly problem: ProgressionProblem };

type Evaluator = (variables: ProgressionVariables) => number;
type BinaryOperator = (left: number, right: number) => number;

const VARIABLE_NAMES = ["load", "reps", "reps_min", "reps_max"] as const;

class ProgressionError extends Error {
  readonly problem: ProgressionProblem;

  constructor(problem: ProgressionProblem) {
    super(JSON.stringify(problem));
    this.problem = problem;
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
    throw new ProgressionError({ code: "unknown_name", name });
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
    throw new ProgressionError({ code: "unknown_function", name });
  }
  return apply;
}

function compileCall(call: jsep.CallExpression): Evaluator {
  const name = calleeName(call);
  const apply = requireFunction(name);
  if (!isPair(call.arguments)) {
    throw new ProgressionError({ code: "needs_two_values", name });
  }
  return compileOperation(apply, call.arguments);
}

function compileBinary(node: jsep.BinaryExpression): Evaluator {
  const apply = BINARY_OPERATORS.get(node.operator);
  if (!apply) {
    throw new ProgressionError({ code: "unknown_operator", name: node.operator });
  }
  return compileOperation(apply, [node.left, node.right]);
}

function compileLiteral({ value }: jsep.Literal): Evaluator {
  if (typeof value !== "number") {
    throw new ProgressionError({ code: "unsupported" });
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
    throw new ProgressionError({ code: "unknown_operator", name: node.operator });
  }
  const argument = compileNode(node.argument);
  return (variables) => -argument(variables);
}

function compileNode(expression: jsep.Expression): Evaluator {
  const node = expression as jsep.CoreExpression;
  switch (node.type) {
    case "Literal":
      return compileLiteral(node);
    case "Identifier":
      return compileVariable(node.name);
    case "BinaryExpression":
      return compileBinary(node);
    case "CallExpression":
      return compileCall(node);
    case "ConditionalExpression":
      return compileCondition(node);
    case "UnaryExpression":
      return compileNegation(node);
    default:
      throw new ProgressionError({ code: "unsupported" });
  }
}

function toProblem(error: unknown): ProgressionProblem {
  return error instanceof ProgressionError
    ? error.problem
    : { code: "syntax", detail: (error as Error).message };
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
