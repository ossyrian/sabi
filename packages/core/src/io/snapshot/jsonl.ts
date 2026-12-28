import { strFromU8, strToU8 } from "fflate";
import Type from "typebox";

import { decode } from "../../db/rows.ts";
import { TABLE_NAMES, type TableName, type TableRows } from "../../db/tables.ts";
import { readAs } from "../../validation/read-as.ts";
import { reportProblems, SNAPSHOT_VERSION, type SnapshotCodec } from "./codec.ts";

const headerSchema = Type.Object({ sabi_archive: Type.Literal(SNAPSHOT_VERSION) });
const lineSchema = Type.Object({
  table: Type.Enum([...TABLE_NAMES]),
  row: Type.Record(Type.String(), Type.Unknown()),
});

export const snapshotJsonl: SnapshotCodec = {
  marshal: (snapshot) => {
    const rows = TABLE_NAMES.flatMap((table) => snapshot[table].map((row) => ({ table, row })));
    const lines = [{ sabi_archive: SNAPSHOT_VERSION }, ...rows];
    return strToU8(`${lines.map((line) => JSON.stringify(line)).join("\n")}\n`);
  },

  unmarshal: (encoded) =>
    reportProblems(() => {
      const [header = "", ...rest] = strFromU8(encoded)
        .split("\n")
        .filter((line) => line.trim() !== "");
      readAs(headerSchema, JSON.parse(header));
      const lines = rest.map((line) => readAs(lineSchema, JSON.parse(line)));
      const read = <Table extends TableName>(table: Table): TableRows[Table][] =>
        lines.filter((line) => line.table === table).map((line) => decode(table, line.row));
      return {
        muscle_groups: read("muscle_groups"),
        exercises: read("exercises"),
        progressions: read("progressions"),
        programs: read("programs"),
        sessions: read("sessions"),
        sets: read("sets"),
        rejected_writes: read("rejected_writes"),
      };
    }),
};
