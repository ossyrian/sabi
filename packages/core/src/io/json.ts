import Type, {
  type StaticDecode,
  type TCodec,
  type TSchema,
  type TString,
  type TUnsafe,
} from "typebox";
import { EncodeUnsafe, Value } from "typebox/value";

export function json<Schema extends TSchema>(
  schema: Schema,
): TCodec<TString, StaticDecode<Schema>> {
  return Type.Codec(Type.String())
    .Decode((text) => Value.Decode(schema, JSON.parse(text)))
    .Encode((value) => JSON.stringify(EncodeUnsafe({}, schema, Value.Clone(value))));
}

function isNested(field: TSchema): boolean {
  return Type.IsArray(field) || Type.IsObject(field);
}

function encodeField(field: TSchema): TSchema {
  return isNested(field) ? json(field) : field;
}

function encodeObject(schema: TSchema): TSchema {
  if (!Type.IsObject(schema)) {
    throw new Error("only an object has fields");
  }
  const fields = Object.entries(schema.properties).map(
    ([name, field]) => [name, encodeField(field)] as const,
  );
  return Type.Object(Object.fromEntries(fields));
}

function encodeFields(schema: TSchema): TSchema {
  return Type.IsUnion(schema) ? Type.Union(schema.anyOf.map(encodeFields)) : encodeObject(schema);
}

export function jsonFields<Schema extends TSchema>(schema: Schema): TUnsafe<StaticDecode<Schema>> {
  return Type.Unsafe<StaticDecode<Schema>>(encodeFields(schema));
}
