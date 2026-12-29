import { serveStatic } from "@hono/node-server/serve-static";
import { API_ROUTES } from "@sabi/core/api/routes";
import type { Credentials } from "@sabi/core/api/schemas/credentials";
import { transactionBatchSchema, type TransactionBatchResponse } from "@sabi/core/api/schemas/data";
import { exportQuerySchema } from "@sabi/core/api/schemas/export";
import { importQuerySchema, type ImportResponse } from "@sabi/core/api/schemas/import";
import type { MessageResponse } from "@sabi/core/api/schemas/message";
import { API_VERSION } from "@sabi/core/api/version";
import { explainError } from "@sabi/core/errors/explain-error";
import { SNAPSHOT_FORMAT_DETAILS, readSnapshotFile } from "@sabi/core/snapshot/formats";
import type { PostgresEngine } from "@sabi/core/postgres";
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
  readonly engine: PostgresEngine;
};

class InvalidRequest extends Error {}

async function readRequest<Result>(read: () => Result | Promise<Result>): Promise<Result> {
  try {
    return await read();
  } catch (error) {
    throw new InvalidRequest(explainError(error), { cause: error });
  }
}

async function signSyncToken(secret: string): Promise<string> {
  return new SignJWT()
    .setProtectedHeader({ alg: "HS256", kid: "sabi" })
    .setSubject("sabi")
    .setAudience("sabi")
    .setIssuedAt()
    .setExpirationTime(TOKEN_LIFETIME)
    .sign(Buffer.from(secret, "base64url"));
}

function answerError(error: Error, context: Context): Response {
  if (error instanceof InvalidRequest) {
    const refusal: MessageResponse = { message: error.message };
    return context.json(refusal, 400);
  }
  console.error("failed to answer a request:", { path: context.req.path, error });
  const response: MessageResponse = { message: "the server failed" };
  return context.json(response, 500);
}

export function createApp(params: AppParams): Hono {
  const { engine, accessToken, syncSecret, powersyncUrl, webRoot } = params;
  const app = new Hono();

  app.onError((error, context) =>
    error instanceof HTTPException ? error.getResponse() : answerError(error, context),
  );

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
      instance_id: engine.instanceId,
      api_version: API_VERSION,
    };
    return context.json(credentials);
  });

  app.post(API_ROUTES.data, async (context) => {
    const { transactions } = await readRequest(async () =>
      Value.Parse(transactionBatchSchema, await context.req.json()),
    );
    const response: TransactionBatchResponse = {
      results: await storeTransactions(engine, transactions),
    };
    return context.json(response);
  });

  app.get(API_ROUTES.export, async (context) => {
    const { format } = await readRequest(() => Value.Parse(exportQuerySchema, context.req.query()));
    const { codec, mediaType, fileExtension } = SNAPSHOT_FORMAT_DETAILS[format];
    const file = Value.Encode(codec, await engine.load());
    return context.body(new Uint8Array(file), 200, {
      "content-type": mediaType,
      "content-disposition": `attachment; filename="sabi${fileExtension}"`,
    });
  });

  app.post(API_ROUTES.import, async (context) => {
    const { existing } = await readRequest(() =>
      Value.Decode(importQuerySchema, context.req.query()),
    );
    const file = new Uint8Array(await context.req.arrayBuffer());
    const snapshot = await readRequest(() => readSnapshotFile(file));
    await engine.save({ snapshot, existing });
    const response: ImportResponse = { rows: Object.values(snapshot).flat().length };
    return context.json(response);
  });

  app.all(`${API_ROUTES.powersync}/*`, async (context) => {
    const { pathname, search } = new URL(context.req.url);
    const target = new URL(pathname.slice(API_ROUTES.powersync.length) + search, powersyncUrl);
    return proxy(target, { raw: context.req.raw, signal: context.req.raw.signal });
  });

  if (webRoot !== null) {
    app.use(serveStatic({ root: webRoot }));
  }

  return app;
}
