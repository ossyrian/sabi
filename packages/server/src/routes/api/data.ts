import { Hono } from "hono";
import { defineHandler } from "hono/handler";

import { DataRequest, DataResponse } from "../../schemas/data.ts";
import { standardSchema } from "../../standard-schema.ts";
import type { Store } from "../../store/index.ts";

export function dataRouter(store: Store) {
  return new Hono().post(
    "/",
    defineHandler({
      json: standardSchema(DataRequest),
      response: standardSchema(DataResponse),
    })(async (_context, { json }) => ({ results: await store.apply(json.transactions) })),
  );
}
