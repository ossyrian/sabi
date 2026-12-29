/**
 * This module is the interface that every engine implements.
 * @module
 */
import type { Snapshot } from "../../models/snapshot.ts";

export type ExistingRows = "replace" | "keep";

export type SaveParams = {
  readonly snapshot: Partial<Snapshot>;
  readonly existing: ExistingRows;
};

export type RejectedWrite = {
  readonly id: string;
  readonly error_code: string;
  readonly message: string;
  readonly operations: string;
  readonly rejected_at: string;
};

export interface Engine {
  readonly load: () => Promise<Snapshot>;
  readonly save: (params: SaveParams) => Promise<void>;
}
