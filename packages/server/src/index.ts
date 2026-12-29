import { serve } from "@hono/node-server";

import { createApp } from "./app.ts";
import { config } from "./config.ts";
import { createStore } from "./store/index.ts";

const LONGEST_SHUTDOWN_MS = 5000;

const store = await createStore({ engine: config.DATABASE_ENGINE, url: config.DATABASE_URL });
const app = createApp({ config, store });

const server = serve({ fetch: app.fetch, port: config.PORT }, () => {
  console.log(`sabi server listening on port ${config.PORT}`);
});

function closeOpenStreams(): void {
  if ("closeAllConnections" in server) {
    server.closeAllConnections();
  }
}

function shutDown(): void {
  server.close(() => void store.close());
  setTimeout(closeOpenStreams, LONGEST_SHUTDOWN_MS).unref();
}

process.once("SIGINT", shutDown);
process.once("SIGTERM", shutDown);
