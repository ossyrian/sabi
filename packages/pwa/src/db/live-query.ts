/**
 * A query whose result updates the screen when the rows change.
 * @module
 */
import { createSubscriber } from "svelte/reactivity";

import { engine } from "./connection.ts";

type WatchedQuery<Row> = Parameters<typeof engine.watch<Row>>[0]["query"];

export class LiveQuery<Row> {
  readonly #subscribe: () => void;
  #items: readonly Row[] | null = null;
  #error: unknown = null;

  constructor(query: WatchedQuery<Row>) {
    this.#subscribe = createSubscriber((update) =>
      engine.watch({
        query,
        onRows: (rows) => {
          this.#items = rows;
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
