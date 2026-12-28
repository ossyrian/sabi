import { rows, type TableName, type TableRows } from "@sabi/core";
import { createSubscriber } from "svelte/reactivity";

import { live } from "./connection.ts";

type StoredRow = Readonly<Record<string, unknown>>;

export type LiveQueryParams<Item> = {
  readonly sql: string;
  readonly parameters?: readonly (string | number | null)[];
  readonly read: (row: StoredRow) => Item;
};

export class LiveQuery<Item> {
  readonly #subscribe: () => void;
  #items: readonly Item[] | null = null;
  #error: Error | null = null;

  constructor(params: LiveQueryParams<Item>) {
    const { sql, parameters = [], read } = params;
    this.#subscribe = createSubscriber((update) => {
      const onError = (error: Error): void => {
        this.#error = error;
        update();
      };
      return live.watch({
        sql,
        parameters,
        onRows: (stored) => {
          try {
            this.#items = stored.map((row) => read(row));
          } catch (error) {
            onError(error instanceof Error ? error : new Error(String(error)));
            return;
          }
          this.#error = null;
          update();
        },
        onError,
      });
    });
  }

  get items(): readonly Item[] | null {
    this.#subscribe();
    if (this.#error) throw this.#error;
    return this.#items;
  }
}

type WatchParams<Table extends TableName> = {
  readonly table: Table;
  readonly clauses?: string;
  readonly parameters?: readonly (string | number | null)[];
};

export function watch<Table extends TableName>(
  params: WatchParams<Table>,
): LiveQuery<TableRows[Table]> {
  const { table, clauses = "", parameters = [] } = params;
  return new LiveQuery({
    sql: `select * from ${table} ${clauses}`,
    parameters,
    read: (row) => rows.decode(table, row),
  });
}
