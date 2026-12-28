import type { Cell, RowChanges } from "./rows.ts";
import type { TableName, TableRows } from "./tables.ts";

export type ExistingRows = "replace" | "keep";

export type WriteParams<Table extends TableName> = {
  readonly table: Table;
  readonly rows: readonly TableRows[Table][];
  readonly existing: ExistingRows;
};

export type UpdateParams = {
  readonly table: TableName;
  readonly id: string;
  readonly changes: RowChanges;
};

export type Where<Table extends TableName> = {
  readonly [Column in keyof TableRows[Table]]?: Extract<TableRows[Table][Column], Cell>;
};

export type ReadParams<Table extends TableName> = {
  readonly table: Table;
  readonly where?: Where<Table>;
};

export type DeleteParams<Table extends TableName> = {
  readonly table: Table;
  readonly where: Where<Table>;
};

export interface Engine {
  read<Table extends TableName>(params: ReadParams<Table>): Promise<TableRows[Table][]>;
  write<Table extends TableName>(params: WriteParams<Table>): Promise<void>;
  update(params: UpdateParams): Promise<void>;
  delete<Table extends TableName>(params: DeleteParams<Table>): Promise<void>;
  transaction<Result>(work: (engine: Engine) => Promise<Result>): Promise<Result>;
}
