/**
 * This module is the interface of the PowerSync engine, which is the database of the PWA.
 * @module
 */
import type { CommonPowerSyncDatabase } from "@powersync/common";

import type { Prescription } from "../../../models/program.ts";
import type { Session } from "../../../models/session.ts";
import type { Snapshot } from "../../../models/snapshot.ts";
import type { SetEntry } from "../../../models/workout-set.ts";
import type { Engine, RejectedWrite } from "../base.ts";

export type StoredTables = Snapshot & { readonly rejected_writes: RejectedWrite[] };
export type StoredTable = keyof StoredTables;
export type StoredRow<Table extends StoredTable> = StoredTables[Table][number];

export type FindParams<Table extends StoredTable> = {
  readonly table: Table;
  readonly where?: Partial<StoredRow<Table>>;
  readonly orderBy?: keyof StoredRow<Table>;
};

type InsertParams<Table extends StoredTable> = {
  readonly table: Table;
  readonly rows: readonly StoredRow<Table>[];
};

type DeleteParams<Table extends StoredTable> = {
  readonly table: Table;
  readonly where: Partial<StoredRow<Table>>;
};

type UpdateParams<Table extends StoredTable> = DeleteParams<Table> & {
  readonly changes: Partial<StoredRow<Table>>;
};

export type ExerciseChoice = Pick<Prescription, "exercise_id" | "variant_id">;

export type HistoryItem = { readonly session: Session; readonly setCount: number };

export interface LocalRows {
  find<Table extends StoredTable>(params: FindParams<Table>): Promise<StoredRow<Table>[]>;
  insert<Table extends StoredTable>(params: InsertParams<Table>): Promise<void>;
  update<Table extends StoredTable>(params: UpdateParams<Table>): Promise<void>;
  delete<Table extends StoredTable>(params: DeleteParams<Table>): Promise<void>;
  /** The ended sessions, latest first. `setCount` counts the completed sets of a session. */
  findHistory(): Promise<HistoryItem[]>;
  /** The completed entries of an exercise in the latest ended session that contains it. */
  findLastEntries(choice: ExerciseChoice): Promise<SetEntry[]>;
  isVariantUsed(variantId: string): Promise<boolean>;
}

export type WatchParams<Result> = {
  readonly tables: readonly StoredTable[];
  readonly read: (rows: LocalRows) => Promise<Result>;
  readonly onResult: (result: Result) => void;
  readonly onError: (error: unknown) => void;
};

export type PowerSyncEngine = Engine & {
  readonly engine: "powersync";
  readonly rows: LocalRows;
  readonly powerSync: CommonPowerSyncDatabase;
  transaction<Result>(work: (rows: LocalRows) => Promise<Result>): Promise<Result>;
  watch<Result>(params: WatchParams<Result>): () => void;
};
