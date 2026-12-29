import { engine as openEngine } from "@sabi/core/db";

const opened = await openEngine({ engine: "powersync" });
if (opened.dialect !== "sqlite") {
  throw new Error(`the app needs a SQLite database: got ${opened.dialect}`);
}

export const engine = opened;
export const { rows, powerSync } = engine;
