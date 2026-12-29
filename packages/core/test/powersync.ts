import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PowerSyncDatabase } from "@powersync/node";
import { onTestFinished } from "vitest";

import { powerSyncSchema } from "../src/db/engines/powersync/engine.ts";

export function openTestPowerSync(): PowerSyncDatabase {
  const database = new PowerSyncDatabase({
    schema: powerSyncSchema,
    database: {
      dbFilename: "test.db",
      dbLocation: mkdtempSync(join(tmpdir(), "sabi-")),
      implementation: { type: "node:sqlite" },
    },
  });
  onTestFinished(async () => database.close());
  return database;
}
