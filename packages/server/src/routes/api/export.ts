import { csv } from "@sabi/core/codecs/csv";
import { jsonl } from "@sabi/core/codecs/jsonl";
import { Hono } from "hono";
import { defineHandler } from "hono/handler";
import { Value } from "typebox/value";

import { ExportRequest } from "../../schemas/export.ts";
import { standardSchema } from "../../standard-schema.ts";
import type { Store } from "../../store/index.ts";

const FORMATS = {
  csv: { codec: csv, mediaType: "application/zip", fileName: "sabi.csv.zip" },
  jsonl: { codec: jsonl, mediaType: "application/jsonl", fileName: "sabi.jsonl" },
};

export function exportRouter(store: Store) {
  return new Hono().get(
    "/",
    defineHandler({ query: standardSchema(ExportRequest) })(async (context, { query }) => {
      const { codec, mediaType, fileName } = FORMATS[query.format];
      const file = Value.Encode(codec, await store.load());
      return context.body(new Uint8Array(file), 200, {
        "content-type": mediaType,
        "content-disposition": `attachment; filename="${fileName}"`,
      });
    }),
  );
}
