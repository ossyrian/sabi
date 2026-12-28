import pg from "pg";

import type { DeleteParams, Engine, ReadParams, UpdateParams, WriteParams } from "../../engine.ts";
import { decode } from "../../rows.ts";
import { columnKinds, type TableName, type TableRows } from "../../tables.ts";
import { classifyPostgresError } from "./errors.ts";

const ISO_FORMAT = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;

type QueryRows = { readonly rows: Record<string, unknown>[] };

function matches(where: object): string {
  const conditions = Object.keys(where).map(
    (column, index) => `${column} is not distinct from $${index + 1}`,
  );
  return conditions.join(" and ") || "true";
}

export class PostgresEngine implements Engine {
  readonly #connection: pg.Pool | pg.PoolClient;

  constructor(connection: pg.Pool | pg.PoolClient) {
    this.#connection = connection;
  }

  async read<Table extends TableName>(params: ReadParams<Table>): Promise<TableRows[Table][]> {
    const { table, where = {} } = params;
    const columns = [...columnKinds(table)].map(([column, kind]) =>
      kind === "timestamp"
        ? `to_char(${column} at time zone 'UTC', ${ISO_FORMAT}) as ${column}`
        : column,
    );
    const { rows } = await this.#query(
      `select ${columns.join(", ")} from ${table} where ${matches(where)} order by id collate "C"`,
      Object.values(where),
    );
    return rows.map((row) => decode(table, row));
  }

  async write<Table extends TableName>(params: WriteParams<Table>): Promise<void> {
    const { table, rows, existing } = params;
    if (rows.length === 0) return;
    const columns = [...columnKinds(table).keys()];
    const updates = columns.map((column) => `${column} = excluded.${column}`).join(", ");
    const onConflict = existing === "keep" ? "do nothing" : `do update set ${updates}`;
    await this.#query(
      `insert into ${table} (${columns.join(", ")})
       select ${columns.join(", ")} from jsonb_populate_recordset(null::${table}, $1::jsonb)
       on conflict (id) ${onConflict}`,
      [JSON.stringify(rows)],
    );
  }

  async update(params: UpdateParams): Promise<void> {
    const { table, id, changes } = params;
    const columns = Object.keys(changes);
    if (columns.length === 0) return;
    await this.#query(
      `update ${table} set ${columns.map((column) => `${column} = changes.${column}`).join(", ")}
       from jsonb_populate_record(null::${table}, $1::jsonb) as changes
       where ${table}.id = $2`,
      [JSON.stringify(changes), id],
    );
  }

  async delete<Table extends TableName>(params: DeleteParams<Table>): Promise<void> {
    const { table, where } = params;
    await this.#query(`delete from ${table} where ${matches(where)}`, Object.values(where));
  }

  async transaction<Result>(work: (engine: Engine) => Promise<Result>): Promise<Result> {
    if (!(this.#connection instanceof pg.Pool)) return work(this);
    const client = await this.#connection.connect().catch((error: unknown) => {
      throw classifyPostgresError(error);
    });
    const transaction = new PostgresEngine(client);
    try {
      await transaction.#query("begin isolation level repeatable read", []);
      const result = await work(transaction);
      await transaction.#query("commit", []);
      client.release();
      return result;
    } catch (error) {
      await transaction.#rollBack(client);
      throw error;
    }
  }

  async #query(sql: string, parameters: unknown[]): Promise<QueryRows> {
    try {
      return await this.#connection.query<Record<string, unknown>>(sql, parameters);
    } catch (error) {
      throw classifyPostgresError(error);
    }
  }

  async #rollBack(client: pg.PoolClient): Promise<void> {
    try {
      await client.query("rollback");
      client.release();
    } catch (error) {
      console.error("closed a connection that could not roll back:", error);
      client.release(true);
    }
  }
}
