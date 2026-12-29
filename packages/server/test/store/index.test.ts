import { expect, it, onTestFinished } from "vitest";

import { createStore } from "../../src/store/index.ts";

it("opens one store, however often it is asked for", async () => {
  const stores = await Promise.all(
    Array.from({ length: 10 }, async () => createStore({ engine: "local", url: "memory://" })),
  );
  onTestFinished(async () => stores[0]?.close());
  expect(new Set(stores).size).toBe(1);
});
