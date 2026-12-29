import Type, { type StaticDecode, type TCodec, type TSchema, type TString } from "typebox";
import { Value } from "typebox/value";
import { parse, stringify } from "yaml";

export function yaml<Schema extends TSchema>(
  schema: Schema,
): TCodec<TString, StaticDecode<Schema>> {
  return Type.Codec(Type.String())
    .Decode((text) => Value.Decode(schema, parse(text)))
    .Encode((value) => stringify(Value.Encode(schema, value)));
}
