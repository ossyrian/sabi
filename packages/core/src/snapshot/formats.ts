import { Value } from "typebox/value";

import type { Snapshot } from "../types/snapshot.ts";
import { snapshotCsv } from "./csv.ts";
import { snapshotJsonl } from "./jsonl.ts";

const ZIP_SIGNATURE = [0x50, 0x4b];

export const SNAPSHOT_FORMATS = ["csv", "jsonl"] as const;

export type SnapshotFormat = (typeof SNAPSHOT_FORMATS)[number];

type SnapshotFormatDetails = {
  readonly codec: typeof snapshotCsv;
  readonly mediaType: string;
  readonly fileExtension: `.${string}`;
};

export const SNAPSHOT_FORMAT_DETAILS: Readonly<Record<SnapshotFormat, SnapshotFormatDetails>> = {
  csv: { codec: snapshotCsv, mediaType: "application/zip", fileExtension: ".csv.zip" },
  jsonl: { codec: snapshotJsonl, mediaType: "application/jsonl", fileExtension: ".jsonl" },
};

export function readSnapshotFile(file: Uint8Array): Snapshot {
  const isZip = ZIP_SIGNATURE.every((byte, index) => file[index] === byte);
  return Value.Decode(isZip ? snapshotCsv : snapshotJsonl, file);
}
