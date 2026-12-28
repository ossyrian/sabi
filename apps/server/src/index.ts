import { serve } from "@hono/node-server";
import { openPostgres } from "@sabi/core/postgres";

import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";

const { port, databaseUrl, ...appConfig } = loadConfig(process.env);
const { engine, instanceId } = await openPostgres(databaseUrl);
const app = createApp({ ...appConfig, engine, instanceId });

const server = serve({ fetch: app.fetch, port }, () => {
  console.log(`sabi server listening on http://localhost:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close();
    process.exit();
  });
}
