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
  if (!variable) throw new ProgressionError("unknown_name", name);
  return (variables) => variables[variable];
}

function compileCall(call: jsep.CallExpression): Evaluator {
  const callee = call.callee as jsep.CoreExpression;
  const name = callee.type === "Identifier" ? callee.name : "";
  const apply = FUNCTIONS.get(name);
  if (!apply) throw new ProgressionError("unknown_function", name);
  const [first, second, ...rest] = call.arguments;
  if (!first || !second || rest.length > 0) throw new ProgressionError("needs_two_values", name);
  const [left, right] = [compileNode(first), compileNode(second)];
  return (variables) => apply(left(variables), right(variables));
}

function compileBinary(node: jsep.BinaryExpression): Evaluator {
  const apply = BINARY_OPERATORS.get(node.operator);
  if (!apply) throw new ProgressionError("unknown_operator", node.operator);
  const [left, right] = [compileNode(node.left), compileNode(node.right)];
  return (variables) => apply(left(variables), right(variables));
}

function compileNode(expression: jsep.Expression): Evaluator {
  const node = expression as jsep.CoreExpression;
  switch (node.type) {
    case "Literal": {
      const { value } = node;
      if (typeof value !== "number") throw new ProgressionError("unsupported", node.raw);
      return () => value;
    }
    case "Identifier":
      return compileVariable(node.name);
    case "BinaryExpression":
      return compileBinary(node);
    case "CallExpression":
      return compileCall(node);
    case "ConditionalExpression": {
      const test = compileNode(node.test);
      const consequent = compileNode(node.consequent);
      const alternate = compileNode(node.alternate);
      return (variables) => (test(variables) === 0 ? alternate(variables) : consequent(variables));
    }
    case "UnaryExpression": {
      if (node.operator !== "-") throw new ProgressionError("unknown_operator", node.operator);
      const argument = compileNode(node.argument);
      return (variables) => -argument(variables);
    }
    default:
      throw new ProgressionError("unsupported", node.type);
  }
}

export function compileProgression(expression: string): CompileProgressionResult {
  try {
    const evaluate = compileNode(jsep(expression));
    return {
      ok: true,
      nextLoad: (variables) => {
        const load = Math.round(evaluate(variables) * 100) / 100;
        return Number.isFinite(load) && load >= 0 ? load : null;
      },
    };
  } catch (error) {
    if (error instanceof ProgressionError) return { ok: false, problem: error.problem };
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, problem: { code: "syntax", detail } };
  }
}
