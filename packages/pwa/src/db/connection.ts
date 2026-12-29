import { engine as openEngine } from "@sabi/core/db";

const opened = await openEngine({ engine: "powersync" });
if (opened.engine !== "powersync") {
  throw new Error(`the app needs the PowerSync engine: got ${opened.engine}`);
}

export const engine = opened;
export const { rows, powerSync } = engine;
