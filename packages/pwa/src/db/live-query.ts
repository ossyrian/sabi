/**
 * A live query is a database query that runs again when its rows change. Components that show the
 * result update with it.
 * @module
 */
import type { FindParams, StoredRow, StoredTable, WatchParams } from "@sabi/core/db/powersync/base";
import { createSubscriber } from "svelte/reactivity";

import { engine } from "./connection.ts";

type Watched<Row> = Pick<WatchParams<readonly Row[]>, "tables" | "read">;

export class LiveQuery<Row> {
  readonly #subscribe: () => void;
  #items: readonly Row[] | null = null;
  #error: unknown = null;

  constructor(watched: Watched<Row>) {
    this.#subscribe = createSubscriber((update) =>
      engine.watch({
        ...watched,
        onResult: (items) => {
          this.#items = items;
          this.#error = null;
          update();
        },
        onError: (error) => {
          this.#error = error;
          update();
        },
      }),
    );
  }

  get items(): readonly Row[] | null {
    this.#subscribe();
    if (this.#error) {
      throw this.#error;
    }
    return this.#items;
  }
}

export function liveRows<Table extends StoredTable>(
  params: FindParams<Table>,
): LiveQuery<StoredRow<Table>> {
  return new LiveQuery({ tables: [params.table], read: async (rows) => rows.find(params) });
}
