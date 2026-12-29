export type ServerProblem =
  | { readonly code: "wrong_token" }
  | { readonly code: "different_version" }
  | { readonly code: "new_database" }
  | { readonly code: "refused"; readonly status: number; readonly detail: string };

export class ServerError extends Error {
  readonly problem: ServerProblem;

  constructor(problem: ServerProblem) {
    super(`the server cannot be used: ${JSON.stringify(problem)}`);
    this.problem = problem;
  }
}
