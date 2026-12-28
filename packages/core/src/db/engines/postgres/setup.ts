import type pg from "pg";
import Type from "typebox";

import { readAs } from "../../../validation/read-as.ts";
import { TABLE_COLUMNS, TABLE_NAMES, type ColumnKind } from "../../tables.ts";

const POSTGRES_TYPES: Readonly<Record<ColumnKind, string>> = {
  text: "text",
  integer: "integer",
  timestamp: "timestamptz",
  json: "jsonb",
};

async function createTables(pool: pg.Pool): Promise<void> {
  for (const table of TABLE_NAMES) {
    await pool.query(`create table if not exists ${table} (id text primary key)`);
    for (const [column, kind] of Object.entries(TABLE_COLUMNS[table])) {
      await pool.query(
        `alter table ${table} add column if not exists ${column} ${POSTGRES_TYPES[kind]}`,
      );
    }
  }
}

async function publishTables(pool: pg.Pool): Promise<void> {
  const { rows } = await pool.query("select 1 from pg_publication where pubname = 'powersync'");
  const action =
    rows.length === 0 ? "create publication powersync for" : "alter publication powersync set";
  await pool.query(`${action} table ${TABLE_NAMES.join(", ")}`);
}

const instanceRowsSchema = Type.Tuple([Type.Object({ id: Type.String() })]);

async function readInstanceId(pool: pg.Pool): Promise<string> {
  await pool.query(
    "create table if not exists sabi_instance (id text not null, singleton boolean primary key default true check (singleton))",
  );
  await pool.query(
    "insert into sabi_instance (id) values (gen_random_uuid()::text) on conflict do nothing",
  );
  const { rows } = await pool.query("select id from sabi_instance");
  const [instance] = readAs(instanceRowsSchema, rows);
  return instance.id;
}

export async function setUpPostgres(pool: pg.Pool): Promise<string> {
  await createTables(pool);
  await publishTables(pool);
  return readInstanceId(pool);
}
