import type { Snapshot } from "../../db/snapshot.ts";
import type { Codec, UnmarshalResult } from "../codec.ts";

export const SNAPSHOT_VERSION = 1;

export type SnapshotProblem = {
  readonly detail: string;
};

export type SnapshotCodec = Codec<Snapshot, Uint8Array, SnapshotProblem>;

export function reportProblems(read: () => Snapshot): UnmarshalResult<Snapshot, SnapshotProblem> {
  try {
    return { ok: true, value: read() };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, problems: [{ detail }] };
  }
}
