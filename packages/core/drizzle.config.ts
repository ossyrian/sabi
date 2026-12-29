import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: ["./src/db/engines/postgres/tables.ts", "./src/db/engines/postgres/engine.ts"],
  out: "./src/db/engines/postgres/migrations",
});
