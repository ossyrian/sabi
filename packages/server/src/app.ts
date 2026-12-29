/**
 * This module is the HTTP application. It mounts every router and middleware on one Hono app.
 * @module
 */
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { cors } from "hono/cors";

import { requireAccessToken } from "./middleware/auth/access-token.ts";
import type { Config } from "./config.ts";
import { apiRouter } from "./routes/api/index.ts";
import { healthRouter } from "./routes/health.ts";
import { powerSyncRouter } from "./routes/powersync.ts";
import type { Store } from "./store/index.ts";

type AppParams = { readonly config: Config; readonly store: Store };

export function createApp({ config, store }: AppParams) {
  return new Hono()
    .use("/api/*", cors(), requireAccessToken(config.SABI_ACCESS_SECRET))
    .route("/api", apiRouter({ store, syncSecret: config.SABI_SYNC_SECRET }))
    .route("/powersync", powerSyncRouter(config.POWERSYNC_URL))
    .route("/health", healthRouter())
    .use(serveStatic({ root: config.SABI_WEB_ROOT }));
}

export type AppType = ReturnType<typeof createApp>;
