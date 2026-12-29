import { API_ROUTES } from "@sabi/core/api/routes";
import { credentialsSchema, type Credentials } from "@sabi/core/api/schemas/credentials";
import {
  transactionBatchResponseSchema,
  type CrudTransaction,
  type TransactionResult,
} from "@sabi/core/api/schemas/data";
import type { ImportQuery } from "@sabi/core/api/schemas/import";
import { API_VERSION } from "@sabi/core/api/version";
import { SNAPSHOT_FORMAT_DETAILS } from "@sabi/core/snapshot/formats";
import type { Snapshot } from "@sabi/core/types/snapshot";
import { Value } from "typebox/value";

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

export type ServerAddress = { readonly url: string; readonly access_token: string };

type CallServerParams = {
  readonly server: ServerAddress;
  readonly path: string;
  readonly body?: string | Uint8Array<ArrayBuffer>;
};

async function toServerError(response: Response): Promise<ServerError> {
  const { status } = response;
  return new ServerError(
    status === 401
      ? { code: "wrong_token" }
      : { code: "refused", status, detail: await response.text() },
  );
}

async function callServer(params: CallServerParams): Promise<unknown> {
  const { server, path, body } = params;
  const request = body === undefined ? { method: "GET" } : { method: "POST", body };
  const headers = { authorization: `Bearer ${server.access_token}` };
  const response = await fetch(`${server.url}${path}`, { ...request, headers });
  await requireAccepted(response);
  return response.json();
}

async function requireAccepted(response: Response): Promise<void> {
  if (!response.ok) {
    throw await toServerError(response);
  }
}

export async function fetchCredentials(server: ServerAddress): Promise<Credentials> {
  const answer = await callServer({ server, path: API_ROUTES.credentials });
  const credentials = Value.Parse(credentialsSchema, answer);
  if (credentials.api_version !== API_VERSION) {
    throw new ServerError({ code: "different_version" });
  }
  return credentials;
}

export async function sendTransactions(
  server: ServerAddress,
  transactions: readonly CrudTransaction[],
): Promise<readonly TransactionResult[]> {
  const body = JSON.stringify({ transactions });
  const answer = await callServer({ server, path: API_ROUTES.data, body });
  return Value.Parse(transactionBatchResponseSchema, answer).results;
}

export async function mergeSnapshot(server: ServerAddress, snapshot: Snapshot): Promise<void> {
  const query: ImportQuery = { existing: "keep" };
  const body = new Uint8Array(Value.Encode(SNAPSHOT_FORMAT_DETAILS.jsonl.codec, snapshot));
  await callServer({ server, path: `${API_ROUTES.import}?${new URLSearchParams(query)}`, body });
}
