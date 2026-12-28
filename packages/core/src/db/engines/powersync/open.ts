import { PowerSyncDatabase, WASQLiteVFS } from "@powersync/web";

import type { Engine } from "../../engine.ts";
import { PowerSyncLive } from "./live.ts";
import { powerSyncSchema } from "./schema.ts";
import { PowerSyncSync } from "./sync.ts";
import { PowerSyncEngine } from "./engine.ts";

export type OpenedPowerSync = {
  readonly engine: Engine;
  readonly live: PowerSyncLive;
  readonly sync: PowerSyncSync;
};

export function openPowerSync(): OpenedPowerSync {
  const database = new PowerSyncDatabase({
    schema: powerSyncSchema,
    database: { dbFilename: "sabi.db", vfs: WASQLiteVFS.IDBBatchAtomicVFS },
  });
  return {
    engine: new PowerSyncEngine(database),
    live: new PowerSyncLive(database),
    sync: new PowerSyncSync(database),
  };
}
