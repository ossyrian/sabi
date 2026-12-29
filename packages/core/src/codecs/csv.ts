/**
 * This module is the codec for the CSV export file. The file is a zip that contains one CSV file
 * for each table.
 * @module
 */
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import Papa from "papaparse";
import Type, { type StaticDecode, type TCodec, type TSchema, type TString } from "typebox";
import { Value } from "typebox/value";

import { ExerciseModel } from "../models/exercise.ts";
import { MuscleGroupModel } from "../models/muscle-group.ts";
import { ProgramModel } from "../models/program.ts";
import { ProgressionModel } from "../models/progression.ts";
import { SessionModel } from "../models/session.ts";
import type { Snapshot } from "../models/snapshot.ts";
import { WorkoutSetModel } from "../models/workout-set.ts";
import { json, jsonFields } from "./json.ts";

const VERSION_FILE = "sabi_archive.txt";

function requireReadable(errors: readonly Papa.ParseError[]): void {
  const [problem] = errors.filter(({ type }) => type !== "Delimiter");
  if (problem) {
    throw new Error(`csv row ${String(problem.row)}: ${problem.message}`);
  }
}

function csvRows<Schema extends TSchema>(schema: Schema): TCodec<TString, StaticDecode<Schema>[]> {
  const row = jsonFields(schema);
  return Type.Codec(Type.String())
    .Decode((text) => {
      const { data, errors } = Papa.parse(text, { header: true, skipEmptyLines: true });
      requireReadable(errors);
      return data.map((cells) => Value.Decode(row, cells));
    })
    .Encode((values) => Papa.unparse(values.map((value) => Value.Encode(row, value))));
}

const VersionSchema = Type.Literal(1);
const version = json(VersionSchema);
const Tables = Type.Object({
  muscle_groups: csvRows(MuscleGroupModel),
  exercises: csvRows(ExerciseModel),
  progressions: csvRows(ProgressionModel),
  programs: csvRows(ProgramModel),
  sessions: csvRows(SessionModel),
  sets: csvRows(WorkoutSetModel),
});

export const csv = Type.Codec(Type.Unsafe<Uint8Array>(Type.Unknown()))
  .Decode((zip): Snapshot => {
    const { [VERSION_FILE]: versionFile, ...files } = unzipSync(zip);
    if (!versionFile) {
      throw new Error(`missing file: ${VERSION_FILE}`);
    }
    Value.Decode(version, strFromU8(versionFile));
    const texts = Object.entries(files).map(([name, file]) => [
      name.replace(/\.csv$/, ""),
      strFromU8(file),
    ]);
    return Value.Decode(Tables, Object.fromEntries(texts));
  })
  .Encode((snapshot) => {
    const files = Object.entries(Value.Encode(Tables, snapshot)).map(([table, text]) => [
      `${table}.csv`,
      strToU8(text),
    ]);
    return zipSync({
      [VERSION_FILE]: strToU8(Value.Encode(version, VersionSchema.const)),
      ...Object.fromEntries(files),
    });
  });
