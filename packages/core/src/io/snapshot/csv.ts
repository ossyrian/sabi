import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import Papa from "papaparse";

import { decode, encode } from "../../db/rows.ts";
import type { Snapshot } from "../../db/snapshot.ts";
import { columnKinds, TABLE_NAMES, type TableName, type TableRows } from "../../db/tables.ts";
import { reportProblems, SNAPSHOT_VERSION, type SnapshotCodec } from "./codec.ts";

const VERSION_FILE = "sabi_archive.txt";

function marshalTable(snapshot: Snapshot, table: TableName): Uint8Array {
  const csv = Papa.unparse({
    fields: [...columnKinds(table).keys()],
    data: snapshot[table].map((row) => encode(table, row)),
  });
  return strToU8(csv);
}

function unmarshalTable<Table extends TableName>(
  table: Table,
  file: Uint8Array | undefined,
): TableRows[Table][] {
  if (!file) throw new Error(`missing file: ${table}.csv`);
  const parsed = Papa.parse<Record<string, string>>(strFromU8(file), {
    header: true,
    skipEmptyLines: true,
  });
  const [problem] = parsed.errors.filter((error) => error.type !== "Delimiter");
  if (problem) throw new Error(`${table}.csv row ${problem.row ?? 0}: ${problem.message}`);
  return parsed.data.map((cells) => {
    const filled = Object.entries(cells).filter(([, cell]) => cell !== "");
    return decode(table, Object.fromEntries(filled));
  });
}

export const snapshotCsv: SnapshotCodec = {
  marshal: (snapshot) =>
    zipSync({
      [VERSION_FILE]: strToU8(String(SNAPSHOT_VERSION)),
      ...Object.fromEntries(
        TABLE_NAMES.map((table) => [`${table}.csv`, marshalTable(snapshot, table)]),
      ),
    }),

  unmarshal: (encoded) =>
    reportProblems(() => {
      const files = unzipSync(encoded);
      const version = files[VERSION_FILE];
      if (!version || Number(strFromU8(version)) !== SNAPSHOT_VERSION) {
        throw new Error(`${VERSION_FILE} must hold version ${SNAPSHOT_VERSION}`);
      }
      const read = <Table extends TableName>(table: Table): TableRows[Table][] =>
        unmarshalTable(table, files[`${table}.csv`]);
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
