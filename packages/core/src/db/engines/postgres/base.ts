/**
 * What an engine that speaks Postgres can do. The `postgres` and `local` backends return it.
 * @module
 */
import type { Engine } from "../base.ts";

export type Cells = Readonly<Record<string, unknown>>;

export type RowId = { readonly table: string; readonly id: string };

export type RejectedWrite = {
  readonly id: string;
  readonly error_code: string;
  readonly message: string;
  readonly operations: string;
  readonly rejected_at: string;
};

export type RowCells = RowId & { readonly cells?: Cells | undefined };

export interface Rows {
  readonly upsert: (params: RowCells) => Promise<void>;
  readonly update: (params: RowCells) => Promise<void>;
  readonly delete: (params: RowId) => Promise<void>;
}

export type PostgresEngine = Engine & {
  readonly dialect: "postgres";
  readonly instanceId: string;
  readonly transaction: <Result>(work: (rows: Rows) => Promise<Result>) => Promise<Result>;
  readonly addRejectedWrite: (rejected: RejectedWrite) => Promise<void>;
  readonly close: () => Promise<void>;
};
