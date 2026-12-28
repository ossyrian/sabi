import type { CommonPowerSyncDatabase } from "@powersync/common";

import type { Cell } from "../../rows.ts";

export type StoredRow = Readonly<Record<string, unknown>>;

export type SelectParams = {
  readonly sql: string;
  readonly parameters: readonly Cell[];
};

export type WatchParams = SelectParams & {
  readonly onRows: (rows: readonly StoredRow[]) => void;
  readonly onError: (error: Error) => void;
};

type StopWatching = () => void;

export class PowerSyncLive {
  readonly #database: CommonPowerSyncDatabase;

  constructor(database: CommonPowerSyncDatabase) {
    this.#database = database;
  }

  async select({ sql, parameters }: SelectParams): Promise<StoredRow[]> {
    return this.#database.getAll<StoredRow>(sql, [...parameters]);
  }

  watch(params: WatchParams): StopWatching {
    const { sql, parameters, onRows, onError } = params;
    const subscription = new AbortController();
    this.#database.watch(
      sql,
      [...parameters],
      { onResult: (result) => onRows(result.array), onError },
      { signal: subscription.signal },
    );
    return () => {
      subscription.abort();
    };
  }
}
