import Type, { type StaticDecode, type TCodec, type TSchema, type TString } from "typebox";
import { Value } from "typebox/value";

import { json } from "./json.ts";

export function jsonl<Schema extends TSchema>(
  schema: Schema,
): TCodec<TString, StaticDecode<Schema>[]> {
  const line = json(schema);
  return Type.Codec(Type.String())
    .Decode((text) =>
      text
        .split("\n")
        .filter((content) => content.trim() !== "")
        .map((content) => Value.Decode(line, content)),
    )
    .Encode((values) => values.map((value) => `${Value.Encode(line, value)}\n`).join(""));
}
