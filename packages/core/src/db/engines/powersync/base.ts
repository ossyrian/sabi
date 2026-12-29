/**
 * What the engine of the app can do: it also reports changes and connects to PowerSync.
 * @module
 */
import type { CommonPowerSyncDatabase } from "@powersync/common";
import type { PowerSyncSQLiteDatabase } from "@powersync/drizzle-driver";
import type { Query } from "drizzle-orm";

import type { Engine } from "../base.ts";

type WatchParams<Row> = {
  readonly query: { toSQL(): Query; execute(): Promise<Row[]> };
  readonly onRows: (rows: readonly Row[]) => void;
  readonly onError: (error: unknown) => void;
};

export type PowerSyncEngine = Engine & {
  readonly dialect: "sqlite";
  watch<Row>(params: WatchParams<Row>): () => void;
  readonly database: PowerSyncSQLiteDatabase;
  readonly powerSync: CommonPowerSyncDatabase;
};
