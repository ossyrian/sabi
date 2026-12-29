import type { WatchParams } from "@sabi/core/powersync";
import { createSubscriber } from "svelte/reactivity";

import { engine } from "./connection.ts";

export class LiveQuery<Row> {
  readonly #subscribe: () => void;
  #items: readonly Row[] | null = null;
  #error: Error | null = null;

  constructor(query: WatchParams<Row>["query"]) {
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
