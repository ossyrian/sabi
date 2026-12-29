import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import Type from "typebox";
import { Value } from "typebox/value";

import { csv } from "../io/csv.ts";
import { json } from "../io/json.ts";
import { exerciseSchema } from "../types/exercise.ts";
import { muscleGroupSchema } from "../types/muscle-group.ts";
import { programSchema } from "../types/program.ts";
import { progressionSchema } from "../types/progression.ts";
import { rejectedWriteSchema } from "../types/rejected-write.ts";
import { sessionSchema } from "../types/session.ts";
import { snapshotVersionSchema, type Snapshot } from "../types/snapshot.ts";
import { workoutSetSchema } from "../types/workout-set.ts";

const VERSION_FILE = "sabi_archive.txt";

const version = json(snapshotVersionSchema);
const tables = Type.Object({
  muscle_groups: csv(muscleGroupSchema),
  exercises: csv(exerciseSchema),
  progressions: csv(progressionSchema),
  programs: csv(programSchema),
  sessions: csv(sessionSchema),
  sets: csv(workoutSetSchema),
  rejected_writes: csv(rejectedWriteSchema),
});

export const snapshotCsv = Type.Codec(Type.Unsafe<Uint8Array>(Type.Unknown()))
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
    return Value.Decode(tables, Object.fromEntries(texts));
  })
  .Encode((snapshot) => {
    const files = Object.entries(Value.Encode(tables, snapshot)).map(([table, text]) => [
      `${table}.csv`,
      strToU8(text),
    ]);
    return zipSync({
      [VERSION_FILE]: strToU8(Value.Encode(version, snapshotVersionSchema.const)),
      ...Object.fromEntries(files),
    });
  });
