import type { Snapshot } from "../../db/snapshot.ts";
import type { UnmarshalResult } from "../codec.ts";
import type { SnapshotCodec, SnapshotProblem } from "./codec.ts";
import { snapshotCsv } from "./csv.ts";
import { snapshotJsonl } from "./jsonl.ts";

const ZIP_SIGNATURE = [0x50, 0x4b];

export const SNAPSHOT_FORMATS = ["csv", "jsonl"] as const;

export type SnapshotFormat = (typeof SNAPSHOT_FORMATS)[number];

type SnapshotFormatDetails = {
  readonly codec: SnapshotCodec;
  readonly mediaType: string;
  readonly fileExtension: `.${string}`;
};

export const SNAPSHOT_FORMAT_DETAILS: Readonly<Record<SnapshotFormat, SnapshotFormatDetails>> = {
  csv: { codec: snapshotCsv, mediaType: "application/zip", fileExtension: ".csv.zip" },
  jsonl: { codec: snapshotJsonl, mediaType: "application/jsonl", fileExtension: ".jsonl" },
};

export function unmarshalSnapshot(encoded: Uint8Array): UnmarshalResult<Snapshot, SnapshotProblem> {
  const isZip = ZIP_SIGNATURE.every((byte, index) => encoded[index] === byte);
  return isZip ? snapshotCsv.unmarshal(encoded) : snapshotJsonl.unmarshal(encoded);
}
