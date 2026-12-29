import { csv } from "@sabi/core/codecs/csv";
import { jsonl } from "@sabi/core/codecs/jsonl";
import type { Snapshot } from "@sabi/core/models/snapshot";
import { Hono } from "hono";
import { defineHandler } from "hono/handler";
import { HTTPException } from "hono/http-exception";
import { Value } from "typebox/value";

import { ImportRequest, ImportResponse } from "../../schemas/import.ts";
import { standardSchema } from "../../standard-schema.ts";
import type { Store } from "../../store/index.ts";

const ZIP_FIRST_BYTE = 0x50;

function chooseCodec(file: Uint8Array) {
  return file[0] === ZIP_FIRST_BYTE ? csv : jsonl;
}

function decodeSnapshot(file: Uint8Array): Snapshot {
  try {
    return Value.Decode(chooseCodec(file), file);
  } catch (cause) {
    throw new HTTPException(400, { message: "the file is not a Sabi archive", cause });
  }
}

export function importRouter(store: Store) {
  return new Hono().post(
    "/",
    defineHandler({
      form: standardSchema(ImportRequest),
      response: standardSchema(ImportResponse),
    })(async (_context, { form }) => {
      const { file, existing = "replace" } = form;
      const snapshot = decodeSnapshot(new Uint8Array(await file.arrayBuffer()));
      await store.save({ snapshot, existing });
      return { rows: Object.values(snapshot).flat().length };
    }),
  );
}
