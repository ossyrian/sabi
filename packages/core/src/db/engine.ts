import type { Snapshot } from "../types/snapshot.ts";

export type ExistingRows = "replace" | "keep";

export type SaveParams = {
  readonly snapshot: Snapshot;
  readonly existing: ExistingRows;
};

export interface Engine {
  load(): Promise<Snapshot>;
  save(params: SaveParams): Promise<void>;
}
