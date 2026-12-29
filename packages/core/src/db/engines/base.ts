/**
 * What every engine can do.
 * @module
 */
import type { Snapshot } from "../../models/snapshot.ts";

export type ExistingRows = "replace" | "keep";

export type SaveParams = {
  readonly snapshot: Partial<Snapshot>;
  readonly existing: ExistingRows;
};

export interface Engine {
  readonly load: () => Promise<Snapshot>;
  readonly save: (params: SaveParams) => Promise<void>;
}
