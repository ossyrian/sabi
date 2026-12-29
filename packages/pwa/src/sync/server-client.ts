/**
 * Calls the server's API. The types come from the server's own routes.
 * @module
 */
import { jsonl } from "@sabi/core/codecs/jsonl";
import type { Snapshot } from "@sabi/core/models/snapshot";
import type { AppType } from "@sabi/server/app";
import {
  DetailedError,
  hc,
  parseResponse,
  type InferRequestType,
  type InferResponseType,
} from "hono/client";
import { Value } from "typebox/value";

import { ServerError, type ServerProblem } from "../errors/server-error.ts";

export type ServerAddress = { readonly url: string; readonly access_token: string };

function openApi(server: ServerAddress) {
  const headers = { authorization: `Bearer ${server.access_token}` };
  return hc<AppType>(server.url, { headers }).api;
}

type Api = ReturnType<typeof openApi>;
type Credentials = InferResponseType<Api["credentials"]["$get"]>;
type SendTransactions = Api["data"]["$post"];

export type CrudTransaction = InferRequestType<SendTransactions>["json"]["transactions"][number];
export type TransactionResult = InferResponseType<SendTransactions, 200>["results"][number];

const API_VERSION: Credentials["api_version"] = 2;

function toProblem({ statusCode, detail }: DetailedError): ServerProblem {
  return statusCode === 401
    ? { code: "wrong_token" }
    : { code: "refused", status: Number(statusCode), detail: JSON.stringify(detail) };
}

function toServerError(error: unknown): unknown {
  return error instanceof DetailedError ? new ServerError(toProblem(error)) : error;
}

async function requireAnswer<Answer>(answer: Promise<Answer>): Promise<Answer> {
  try {
    return await answer;
  } catch (error) {
    throw toServerError(error);
  }
}

export async function fetchCredentials(server: ServerAddress): Promise<Credentials> {
  const credentials = await requireAnswer(parseResponse(openApi(server).credentials.$get()));
  if (credentials.api_version !== API_VERSION) {
    throw new ServerError({ code: "different_version" });
  }
  return credentials;
}

export async function sendTransactions(
  server: ServerAddress,
  transactions: CrudTransaction[],
): Promise<readonly TransactionResult[]> {
  const sending = openApi(server).data.$post({ json: { transactions } });
  return (await requireAnswer(parseResponse(sending))).results;
}

export async function mergeSnapshot(server: ServerAddress, snapshot: Snapshot): Promise<void> {
  const file = new File([new Uint8Array(Value.Encode(jsonl, snapshot))], "sabi.jsonl");
  const merging = openApi(server).import.$post({ form: { file, existing: "keep" } });
  await requireAnswer(parseResponse(merging));
}
