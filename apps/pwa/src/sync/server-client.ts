import {
  API_ROUTES,
  API_VERSION,
  credentialsSchema,
  readAs,
  SNAPSHOT_FORMAT_DETAILS,
  transactionBatchResponseSchema,
  type Credentials,
  type CrudTransaction,
  type ImportQuery,
  type Snapshot,
  type TransactionResult,
} from "@sabi/core";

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

async function callServer(params: CallServerParams): Promise<unknown> {
  const { server, path, body } = params;
  const response = await fetch(`${server.url}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { authorization: `Bearer ${server.access_token}` },
    body: body ?? null,
  });
  if (response.status === 401) throw new ServerError({ code: "wrong_token" });
  if (!response.ok) {
    const { status } = response;
    throw new ServerError({ code: "refused", status, detail: await response.text() });
  }
  return response.json();
}

export async function fetchCredentials(server: ServerAddress): Promise<Credentials> {
  const answer = await callServer({ server, path: API_ROUTES.credentials });
  const credentials = readAs(credentialsSchema, answer);
  if (credentials.api_version !== API_VERSION) throw new ServerError({ code: "different_version" });
  return credentials;
}

export async function sendTransactions(
  server: ServerAddress,
  transactions: readonly CrudTransaction[],
): Promise<readonly TransactionResult[]> {
  const body = JSON.stringify({ transactions });
  const answer = await callServer({ server, path: API_ROUTES.data, body });
  return readAs(transactionBatchResponseSchema, answer).results;
}

export async function mergeSnapshot(server: ServerAddress, snapshot: Snapshot): Promise<void> {
  const query: ImportQuery = { existing: "keep" };
  const body = new Uint8Array(SNAPSHOT_FORMAT_DETAILS.jsonl.codec.marshal(snapshot));
  await callServer({ server, path: `${API_ROUTES.import}?${new URLSearchParams(query)}`, body });
}
