import type { Engine, TableName, TableRows, Where } from "@sabi/core";

import { engine } from "./connection.ts";

export type ChangeParams<Table extends TableName> = {
  readonly table: Table;
  readonly id: string;
  readonly change: (row: TableRows[Table]) => TableRows[Table];
};

export async function changeWithin<Table extends TableName>(
  transaction: Engine,
  params: ChangeParams<Table>,
): Promise<TableRows[Table]> {
  const { table, id, change: apply } = params;
  const [stored] = await transaction.read({ table, where: { id } as Where<Table> });
  if (!stored) throw new Error(`no row in ${table}: ${id}`);
  const row = apply(stored);
  await transaction.update({ table, id, changes: row });
  return row;
}

export async function change<Table extends TableName>(params: ChangeParams<Table>): Promise<void> {
  await engine.transaction(async (transaction) => {
    await changeWithin(transaction, params);
  });
}

export async function add<Table extends TableName>(
  table: Table,
  row: TableRows[Table],
): Promise<void> {
  await engine.write({ table, rows: [row], existing: "keep" });
}

export async function remove(table: TableName, id: string): Promise<void> {
  await engine.delete({ table, where: { id } });
}
