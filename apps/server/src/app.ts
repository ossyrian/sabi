import { serveStatic } from "@hono/node-server/serve-static";
import {
  API_ROUTES,
  API_VERSION,
  snapshotSize,
  describeMismatch,
  exportQuerySchema,
  importQuerySchema,
  loadSnapshot,
  saveSnapshot,
  SNAPSHOT_FORMAT_DETAILS,
  transactionBatchSchema,
  unmarshalSnapshot,
  type Credentials,
  type Engine,
  type ImportResponse,
  type MessageResponse,
  type TransactionBatchResponse,
} from "@sabi/core";
import { Hono, type Context } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { proxy } from "hono/proxy";
import { SignJWT } from "jose";
import { Value } from "typebox/value";

import type { Config } from "./config.ts";
import { storeTransactions } from "./store-transactions.ts";

const TOKEN_LIFETIME = "15m";
const WRONG_TOKEN = { message: { message: "missing or wrong access token" } };

export type AppParams = Omit<Config, "port" | "databaseUrl"> & {
  readonly engine: Engine;
  readonly instanceId: string;
};

async function signSyncToken(secret: string): Promise<string> {
  return new SignJWT()
    .setProtectedHeader({ alg: "HS256", kid: "sabi" })
    .setSubject("sabi")
    .setAudience("sabi")
    .setIssuedAt()
    .setExpirationTime(TOKEN_LIFETIME)
    .sign(Buffer.from(secret, "base64url"));
}

function refuse(context: Context, message: string): Response {
  const response: MessageResponse = { message };
  return context.json(response, 400);
}

export function createApp(params: AppParams): Hono {
  const { engine, instanceId, accessToken, syncSecret, powersyncUrl, webRoot } = params;
  const app = new Hono();

  app.onError((error, context) => {
    if (error instanceof HTTPException) return error.getResponse();
    console.error("failed to answer a request:", { path: context.req.path, error });
    const response: MessageResponse = { message: "the server failed" };
    return context.json(response, 500);
  });

  app.get("/health", (context) => context.json({ api_version: API_VERSION }));

  app.use(
    "/api/*",
    cors(),
    bearerAuth({
      token: accessToken,
      invalidToken: WRONG_TOKEN,
      noAuthenticationHeader: WRONG_TOKEN,
    }),
  );

  app.get(API_ROUTES.credentials, async (context) => {
    const credentials: Credentials = {
      token: await signSyncToken(syncSecret),
      instance_id: instanceId,
      api_version: API_VERSION,
    };
    return context.json(credentials);
  });

  app.post(API_ROUTES.data, async (context) => {
    const batch: unknown = await context.req.json();
    if (!Value.Check(transactionBatchSchema, batch)) {
      return refuse(context, describeMismatch(transactionBatchSchema, batch));
    }
    const response: TransactionBatchResponse = {
      results: await storeTransactions(engine, batch.transactions),
    };
    return context.json(response);
  });

  app.get(API_ROUTES.export, async (context) => {
    const query: unknown = context.req.query();
    if (!Value.Check(exportQuerySchema, query)) {
      return refuse(context, describeMismatch(exportQuerySchema, query));
    }
    const { codec, mediaType, fileExtension } = SNAPSHOT_FORMAT_DETAILS[query.format];
    return context.body(new Uint8Array(codec.marshal(await loadSnapshot(engine))), 200, {
      "content-type": mediaType,
      "content-disposition": `attachment; filename="sabi${fileExtension}"`,
    });
  });

  app.post(API_ROUTES.import, async (context) => {
    const query = Value.Default(importQuerySchema, context.req.query());
    if (!Value.Check(importQuerySchema, query)) {
      return refuse(context, describeMismatch(importQuerySchema, query));
    }
    const parsed = unmarshalSnapshot(new Uint8Array(await context.req.arrayBuffer()));
    if (!parsed.ok) {
      return refuse(context, parsed.problems.map((problem) => problem.detail).join("\n"));
    }
    await saveSnapshot({ engine, snapshot: parsed.value, existing: query.existing });
    const response: ImportResponse = { rows: snapshotSize(parsed.value) };
    return context.json(response);
  });

  app.all(`${API_ROUTES.powersync}/*`, async (context) => {
    const { pathname, search } = new URL(context.req.url);
    const target = new URL(pathname.slice(API_ROUTES.powersync.length) + search, powersyncUrl);
    return proxy(target, { raw: context.req.raw, signal: context.req.raw.signal });
  });

  if (webRoot !== null) app.use(serveStatic({ root: webRoot }));

  return app;
}
