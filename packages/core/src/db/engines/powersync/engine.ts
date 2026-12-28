import type { CommonPowerSyncDatabase, Transaction } from "@powersync/common";

import type { DeleteParams, Engine, ReadParams, UpdateParams, WriteParams } from "../../engine.ts";
import { decode, encode } from "../../rows.ts";
import { columnKinds, type TableName, type TableRows } from "../../tables.ts";

function matches(where: object): string {
  const conditions = Object.keys(where).map((column) => `${column} is ?`);
  return conditions.join(" and ") || "true";
}

export class PowerSyncEngine implements Engine {
  readonly #connection: CommonPowerSyncDatabase | Transaction;

  constructor(connection: CommonPowerSyncDatabase | Transaction) {
    this.#connection = connection;
  }

  async read<Table extends TableName>(params: ReadParams<Table>): Promise<TableRows[Table][]> {
    const { table, where = {} } = params;
    const rows = await this.#connection.getAll<Record<string, unknown>>(
      `select * from ${table} where ${matches(where)} order by id`,
      Object.values(where),
    );
    return rows.map((row) => decode(table, row));
  }

  async transaction<Result>(work: (engine: Engine) => Promise<Result>): Promise<Result> {
    const connection = this.#connection;
    if (!("writeTransaction" in connection)) return work(this);
    return connection.writeTransaction(async (transaction) =>
      work(new PowerSyncEngine(transaction)),
    );
  }

  async write<Table extends TableName>(params: WriteParams<Table>): Promise<void> {
    if ("writeTransaction" in this.#connection) {
      await this.transaction(async (engine) => engine.write(params));
      return;
    }
    const { table, rows, existing } = params;
    const stored = await this.#connection.getAll<{ id: string }>(
      `select id from ${table} where id in (select value from json_each(?))`,
      [JSON.stringify(rows.map(({ id }) => id))],
    );
    const storedIds = new Set(stored.map(({ id }) => id));
    const columns = [...columnKinds(table).keys()];
    const values = columns.map((column) => `value->>'${column}'`);
    const added = rows.filter(({ id }) => !storedIds.has(id)).map((row) => encode(table, row));
    await this.#connection.execute(
      `insert into ${table} (${columns.join(", ")}) select ${values.join(", ")} from json_each(?)`,
      [JSON.stringify(added)],
    );
    if (existing === "keep") return;
    for (const changes of rows.filter(({ id }) => storedIds.has(id))) {
      await this.update({ table, id: changes.id, changes });
    }
  }

  async update(params: UpdateParams): Promise<void> {
    const { table, id, changes } = params;
    const cells = Object.entries(encode(table, changes)).filter(([column]) => column !== "id");
    if (cells.length === 0) return;
    await this.#connection.execute(
      `update ${table} set ${cells.map(([column]) => `${column} = ?`).join(", ")} where id = ?`,
      [...cells.map(([, cell]) => cell), id],
    );
  }

  async delete<Table extends TableName>(params: DeleteParams<Table>): Promise<void> {
    const { table, where } = params;
    await this.#connection.execute(
      `delete from ${table} where ${matches(where)}`,
      Object.values(where),
    );
  }
}
