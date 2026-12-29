/**
 * This module is the interface of the Postgres engine. The `postgres` and `local` backends both
 * return this engine.
 * @module
 */
import type { Engine, RejectedWrite } from "../base.ts";

export type Cells = Readonly<Record<string, unknown>>;

export type RowId = { readonly table: string; readonly id: string };

export type RowCells = RowId & { readonly cells?: Cells | undefined };

export interface Rows {
  readonly upsert: (params: RowCells) => Promise<void>;
  readonly update: (params: RowCells) => Promise<void>;
  readonly delete: (params: RowId) => Promise<void>;
}

export type PostgresEngine = Engine & {
  readonly engine: "postgres" | "local";
  readonly instanceId: string;
  readonly transaction: <Result>(work: (rows: Rows) => Promise<Result>) => Promise<Result>;
  readonly addRejectedWrite: (rejected: RejectedWrite) => Promise<void>;
  readonly close: () => Promise<void>;
};
