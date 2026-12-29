/**
 * This module is the codec for the JSON Lines export file. The file has one header line and one
 * line for each row.
 * @module
 */
import { strFromU8, strToU8 } from "fflate";
import Type, { type StaticDecode, type TCodec, type TSchema, type TString } from "typebox";
import { Value } from "typebox/value";

import { SnapshotModel, TableNameModel, type Snapshot } from "../models/snapshot.ts";
import { json } from "./json.ts";

function jsonLines<Schema extends TSchema>(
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

const HeaderSchema = Type.Object({ sabi_archive: Type.Literal(1) });
const IgnoredTableSchema = Type.Literal("rejected_writes");
const RowSchema = Type.Object({
  table: Type.Union([TableNameModel, IgnoredTableSchema]),
  row: Type.Unknown(),
});
const tableNames = TableNameModel.anyOf.map((literal) => literal.const);

const lines = jsonLines(Type.Union([HeaderSchema, RowSchema]));

export const jsonl = Type.Codec(Type.Unsafe<Uint8Array>(Type.Unknown()))
  .Decode((file): Snapshot => {
    const [header, ...rest] = Value.Decode(lines, strFromU8(file));
    Value.Assert(HeaderSchema, header);
    const rows = Value.Parse(Type.Array(RowSchema), rest);
    const tables = tableNames.map((name) => [
      name,
      rows.filter(({ table }) => table === name).map(({ row }) => row),
    ]);
    return Value.Decode(SnapshotModel, Object.fromEntries(tables));
  })
  .Encode((snapshot) => {
    const rows = tableNames.flatMap((table) => snapshot[table].map((row) => ({ table, row })));
    const header = { sabi_archive: HeaderSchema.properties.sabi_archive.const };
    return strToU8(Value.Encode(lines, [header, ...rows]));
  });
