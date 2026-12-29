import Papa from "papaparse";
import Type, { type StaticDecode, type TCodec, type TSchema, type TString } from "typebox";
import { Value } from "typebox/value";

import { jsonFields } from "./json.ts";

function requireReadable(errors: readonly Papa.ParseError[]): void {
  const [problem] = errors.filter(({ type }) => type !== "Delimiter");
  if (problem) {
    throw new Error(`csv row ${String(problem.row)}: ${problem.message}`);
  }
}

export function csv<Schema extends TSchema>(
  schema: Schema,
): TCodec<TString, StaticDecode<Schema>[]> {
  const row = jsonFields(schema);
  return Type.Codec(Type.String())
    .Decode((text) => {
      const { data, errors } = Papa.parse(text, { header: true, skipEmptyLines: true });
      requireReadable(errors);
      return data.map((cells) => Value.Decode(row, cells));
    })
    .Encode((values) => Papa.unparse(values.map((value) => Value.Encode(row, value))));
}
