import { strFromU8, strToU8 } from "fflate";
import Type from "typebox";
import { Value } from "typebox/value";

import { jsonl } from "../io/jsonl.ts";
import {
  snapshotSchema,
  snapshotVersionSchema,
  tableNameSchema,
  type Snapshot,
} from "../types/snapshot.ts";

const headerSchema = Type.Object({ sabi_archive: snapshotVersionSchema });
const rowSchema = Type.Object({ table: tableNameSchema, row: Type.Unknown() });
const tableNames = tableNameSchema.anyOf.map((literal) => literal.const);

const lines = jsonl(Type.Union([headerSchema, rowSchema]));

export const snapshotJsonl = Type.Codec(Type.Unsafe<Uint8Array>(Type.Unknown()))
  .Decode((file): Snapshot => {
    const [header, ...rest] = Value.Decode(lines, strFromU8(file));
    Value.Assert(headerSchema, header);
    const rows = Value.Parse(Type.Array(rowSchema), rest);
    const tables = tableNames.map((name) => [
      name,
      rows.filter(({ table }) => table === name).map(({ row }) => row),
    ]);
    return Value.Decode(snapshotSchema, Object.fromEntries(tables));
  })
  .Encode((snapshot) => {
    const rows = tableNames.flatMap((table) => snapshot[table].map((row) => ({ table, row })));
    const header = { sabi_archive: snapshotVersionSchema.const };
    return strToU8(Value.Encode(lines, [header, ...rows]));
  });
