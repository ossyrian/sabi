import { PowerSyncDatabase, WASQLiteVFS } from "@powersync/web";

import type { PowerSyncEngine } from "./base.ts";
import { createEngine, powerSyncSchema } from "./engine.ts";

export function engine(): PowerSyncEngine {
  return createEngine(
    new PowerSyncDatabase({
      schema: powerSyncSchema,
      database: { dbFilename: "sabi.db", vfs: WASQLiteVFS.IDBBatchAtomicVFS },
    }),
  );
}
