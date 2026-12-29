import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { credentialsSchema } from "@sabi/core/api/schemas/credentials";
import {
  transactionBatchResponseSchema,
  type TransactionResult,
  type CrudEntry,
} from "@sabi/core/api/schemas/data";
import {
  readSnapshotFile,
  SNAPSHOT_FORMAT_DETAILS,
  SNAPSHOT_FORMATS,
} from "@sabi/core/snapshot/formats";
import { benchPress, row, snapshot } from "@sabi/core/fixture";
import { openPostgres, type PostgresEngine } from "@sabi/core/postgres";
import { decodeJwt } from "jose";
import { Value } from "typebox/value";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";

import { createApp } from "../src/app.ts";

const ACCESS_TOKEN = "a-long-enough-access-token";

const { id, notes: _notes, archived_at: _archivedAt, ...stored } = benchPress;

const putBench: CrudEntry = {
  op: "PUT",
  table: "exercises",
  id,
  op_data: {
    ...stored,
    variants: JSON.stringify(stored.variants),
    muscle_groups: JSON.stringify(stored.muscle_groups),
  },
};
const renameBench: CrudEntry = {
  op: "PATCH",
  table: "exercises",
  id,
  op_data: { name: "Flat Press", notes: "Pause" },
};
const deleteBench: CrudEntry = { op: "DELETE", table: "exercises", id };
const renamed = { ...benchPress, name: "Flat Press", notes: "Pause" };

const file = new Uint8Array(Value.Encode(SNAPSHOT_FORMAT_DETAILS.jsonl.codec, snapshot));

const appParams = {
  accessToken: ACCESS_TOKEN,
  syncSecret: "0".repeat(64),
  powersyncUrl: "http://powersync.invalid",
  webRoot: null,
};

let server: PGLiteSocketServer;
let engine: PostgresEngine;
let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  server = new PGLiteSocketServer({ db: new PGlite(), port: 0 });
  await server.start();
  engine = await openPostgres(`postgresql://postgres@${server.getServerConn()}/postgres`);
  app = createApp({ ...appParams, engine });
  onTestFinished(async () => {
    await engine.close();
    await server.stop();
  });
});

type CallParams = { readonly path: string; readonly body?: string | Uint8Array<ArrayBuffer> };

async function call(params: CallParams): Promise<Response> {
  const { path, body } = params;
  const request = body === undefined ? { method: "GET" } : { method: "POST", body };
  const headers = { authorization: `Bearer ${ACCESS_TOKEN}` };
  return app.request(path, { ...request, headers });
}

async function upload(...transactions: CrudEntry[][]): Promise<TransactionResult[]> {
  const body = JSON.stringify({ transactions: transactions.map((crud) => ({ crud })) });
  const response = await call({ path: "/api/data", body });
  return Value.Parse(transactionBatchResponseSchema, await response.json()).results;
}

describe("access", () => {
  it("needs the access token", async () => {
    const response = await app.request("/api/credentials", {
      headers: { authorization: "Bearer wrong" },
    });
    expect(response.status).toBe(401);
  });

  it("gives a device a token for the sync service", async () => {
    const response = await call({ path: "/api/credentials" });
    const credentials = Value.Parse(credentialsSchema, await response.json());
    expect(decodeJwt(credentials.token)).toMatchObject({ aud: "sabi", sub: "sabi" });
  });
});

describe("uploaded transactions", () => {
  it.each([
    { name: "can arrive twice", crud: [putBench, putBench], expected: [benchPress] },
    { name: "change only given columns", crud: [putBench, renameBench], expected: [renamed] },
    { name: "delete a row", crud: [putBench, deleteBench], expected: [] },
    { name: "ignore a change to a missing row", crud: [renameBench, deleteBench], expected: [] },
  ])("$name", async ({ crud, expected }) => {
    expect(await upload(crud)).toEqual([{ status: "success" }]);
    expect((await engine.load()).exercises).toEqual(expected);
  });

  it("keep what another device changed in columns that a repeated insert leaves out", async () => {
    await upload([putBench], [{ ...renameBench, op_data: { notes: "Pause" } }], [putBench]);
    expect((await engine.load()).exercises).toEqual([{ ...benchPress, notes: "Pause" }]);
  });

  it.each([
    {
      name: "data that does not fit",
      bad: { ...putBench, id: "bad", op_data: { name: "" } },
      code: "INVALID_DATA",
    },
    {
      name: "a value that Postgres cannot store",
      bad: { ...putBench, id: "bad", op_data: { ...putBench.op_data, name: "a\u0000b" } },
      code: "INVALID_DATA",
    },
    {
      name: "a table it does not know",
      bad: { op: "PUT", table: "from_a_newer_app", id: "bad", op_data: {} },
      code: "SCHEMA_MISMATCH",
    },
    {
      name: "a table of its own",
      bad: { op: "DELETE", table: "sabi_instance", id: "bad" },
      code: "SCHEMA_MISMATCH",
    },
  ] as const)("are rejected whole, and kept, because of $name", async ({ bad, code }) => {
    const results = await upload([putBench, bad], [deleteBench]);
    expect(results).toMatchObject([
      {
        status: "fatal_error",
        requires_client_handling: false,
        failed_operation: { error_code: code, operation_index: 1 },
      },
      { status: "not_attempted" },
    ]);
    const { exercises, rejected_writes: rejected } = await engine.load();
    expect(exercises).toEqual([]);
    expect(rejected).toMatchObject([{ error_code: code }]);
    expect(rejected.map(({ operations }) => JSON.parse(operations))).toEqual([[putBench, bad]]);
  });

  it("are rejected, and kept, when the server has a bug", async () => {
    const failToDelete = (): never => {
      throw new TypeError("a bug");
    };
    const transact: PostgresEngine["transact"] = async (work) =>
      engine.transact(async (transaction) =>
        work(Object.create(transaction, { delete: { value: failToDelete } })),
      );
    app = createApp({ ...appParams, engine: { ...engine, transact } });
    expect(await upload([putBench, deleteBench])).toMatchObject([
      {
        status: "fatal_error",
        requires_client_handling: false,
        failed_operation: { error_code: "UNCLASSIFIED_ERROR", operation_index: 1 },
      },
    ]);
    expect(await upload([putBench])).toEqual([{ status: "success" }]);
    const { rejected_writes: rejected } = await engine.load();
    expect(rejected).toMatchObject([{ error_code: "UNCLASSIFIED_ERROR", message: "a bug" }]);
  });

  it("stay on the device while the database is down", async () => {
    await server.stop();
    expect(await upload([putBench], [deleteBench])).toMatchObject([
      { status: "retryable_error" },
      { status: "not_attempted" },
    ]);
  });

  it("are refused as a request when they are something else", async () => {
    const response = await call({ path: "/api/data", body: '{"changes":[]}' });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: expect.any(String) });
  });
});

describe("import and export", () => {
  it.each([
    { name: "replaces rows with the same id", query: "", expected: benchPress },
    { name: "can keep the rows that exist", query: "?existing=keep", expected: renamed },
  ])("$name", async ({ query, expected }) => {
    await upload([putBench, renameBench]);
    const imported = await call({ path: `/api/import${query}`, body: file });
    expect(await imported.json()).toEqual({ rows: Object.values(snapshot).flat().length });
    expect((await engine.load()).exercises).toEqual([expected, row]);
  });

  it.each(SNAPSHOT_FORMATS)("exports every row as %s", async (format) => {
    await engine.save({ snapshot, existing: "replace" });
    const exported = await call({ path: `/api/export?format=${format}` });
    const content = new Uint8Array(await exported.arrayBuffer());
    expect(readSnapshotFile(content)).toEqual(snapshot);
  });

  it("changes nothing when the file is not an archive", async () => {
    await upload([putBench]);
    expect((await call({ path: "/api/import", body: "nonsense" })).status).toBe(400);
    expect((await engine.load()).exercises).toEqual([benchPress]);
  });
});
