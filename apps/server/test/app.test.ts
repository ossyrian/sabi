import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import {
  credentialsSchema,
  readAs,
  SNAPSHOT_FORMAT_DETAILS,
  SNAPSHOT_FORMATS,
  transactionBatchResponseSchema,
  type TransactionResult,
  type CrudEntry,
  type Exercise,
  type Snapshot,
  type SnapshotFormat,
} from "@sabi/core";
import { openPostgres, type OpenedPostgres } from "@sabi/core/postgres";
import { decodeJwt } from "jose";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";

import { createApp } from "../src/app.ts";

const ACCESS_TOKEN = "a-long-enough-access-token";
const CREATED_AT = "2026-01-05T09:00:00.123Z";

const squat: Exercise = {
  id: "squat",
  name: "Squat",
  notes: "It's deep",
  variants: [{ id: "front", name: "Front" }],
  muscle_groups: [{ type: "primary", muscle_group_id: "quads" }],
  created_at: CREATED_AT,
  archived_at: null,
};

const snapshot: Snapshot = {
  rejected_writes: [],
  muscle_groups: [],
  exercises: [squat],
  progressions: [],
  programs: [],
  sessions: [],
  sets: [
    {
      id: "set-1",
      session_id: "s",
      block_id: "b",
      position: 2,
      type: "single",
      entries: [{ exercise_id: "squat", variant_id: null, load: 102.5, reps: 5 }],
      completed_at: CREATED_AT,
    },
  ],
};

const putSquat: CrudEntry = {
  op: "PUT",
  table: "exercises",
  id: "squat",
  op_data: {
    name: "Squat",
    notes: "It's deep",
    variants: '[{"id":"front","name":"Front"}]',
    muscle_groups: '[{"type":"primary","muscle_group_id":"quads"}]',
    created_at: CREATED_AT,
  },
};

function readSnapshotFile(format: SnapshotFormat, file: ArrayBuffer): Snapshot {
  const result = SNAPSHOT_FORMAT_DETAILS[format].codec.unmarshal(new Uint8Array(file));
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  return result.value;
}

function snapshotFile(format: SnapshotFormat): Uint8Array<ArrayBuffer> {
  return new Uint8Array(SNAPSHOT_FORMAT_DETAILS[format].codec.marshal(snapshot));
}

const servers = new Map<string, PGLiteSocketServer>();

async function servePostgres(): Promise<string> {
  const server = new PGLiteSocketServer({ db: new PGlite(), port: 0, maxConnections: 2 });
  await server.start();
  const url = `postgresql://postgres@${server.getServerConn()}/postgres`;
  servers.set(url, server);
  onTestFinished(async () => stopPostgres(url));
  return url;
}

async function stopPostgres(url: string): Promise<void> {
  await servers.get(url)?.stop();
  servers.delete(url);
}

async function openTestDatabase(url: string): Promise<OpenedPostgres> {
  const opened = await openPostgres(url);
  onTestFinished(async () => opened.close());
  return opened;
}

const appParams = {
  accessToken: ACCESS_TOKEN,
  syncSecret: "0".repeat(64),
  powersyncUrl: "http://powersync.invalid",
  webRoot: null,
};

type App = ReturnType<typeof createApp>;

async function startApp(): Promise<App> {
  const { engine, instanceId } = await openTestDatabase(await servePostgres());
  return createApp({ ...appParams, engine, instanceId });
}

let app: App;

beforeEach(async () => {
  app = await startApp();
});

type CallParams = { readonly path: string; readonly body?: string | Uint8Array<ArrayBuffer> };

async function call(params: CallParams): Promise<Response> {
  const { path, body = null } = params;
  return app.request(path, {
    method: body === null ? "GET" : "POST",
    headers: { authorization: `Bearer ${ACCESS_TOKEN}` },
    body,
  });
}

async function upload(...transactions: CrudEntry[][]): Promise<TransactionResult[]> {
  const body = JSON.stringify({ transactions: transactions.map((crud) => ({ crud })) });
  const response = await call({ path: "/api/data", body });
  return readAs(transactionBatchResponseSchema, await response.json()).results;
}

async function readServer(): Promise<Snapshot> {
  const response = await call({ path: "/api/export?format=jsonl" });
  return readSnapshotFile("jsonl", await response.arrayBuffer());
}

async function readExercises(): Promise<Exercise[]> {
  return (await readServer()).exercises;
}

describe("access", () => {
  it.each(["/api/credentials", "/api/export?format=jsonl"])(
    "%s needs the access token",
    async (path) => {
      const response = await app.request(path, { headers: { authorization: "Bearer wrong" } });
      expect(response.status).toBe(401);
    },
  );

  it("gives a device a token for the sync service", async () => {
    const response = await call({ path: "/api/credentials" });
    const credentials = readAs(credentialsSchema, await response.json());
    expect(decodeJwt(credentials.token)).toMatchObject({ aud: "sabi", sub: "sabi" });
  });
});

const renameSquat: CrudEntry = {
  op: "PATCH",
  table: "exercises",
  id: "squat",
  op_data: { name: "Back squat", notes: null },
};
const deleteSquat: CrudEntry = { op: "DELETE", table: "exercises", id: "squat" };
const renamedSquat = { ...squat, name: "Back squat", notes: null };

describe("uploaded transactions", () => {
  it.each([
    { name: "store a new row", crud: [putSquat], expected: [squat] },
    { name: "can arrive twice", crud: [putSquat, putSquat], expected: [squat] },
    { name: "change only given columns", crud: [putSquat, renameSquat], expected: [renamedSquat] },
    { name: "delete a row", crud: [putSquat, deleteSquat], expected: [] },
    { name: "ignore a change to a missing row", crud: [renameSquat, deleteSquat], expected: [] },
  ])("$name", async ({ crud, expected }) => {
    expect(await upload(crud)).toEqual([{ status: "success" }]);
    expect(await readExercises()).toEqual(expected);
  });

  it("keep what another device changed in columns that a repeated insert leaves out", async () => {
    const { notes: _notes, ...withoutNotes } = putSquat.op_data ?? {};
    const insert: CrudEntry = { ...putSquat, op_data: withoutNotes };
    await upload([insert], [{ ...renameSquat, op_data: { notes: "Use a belt" } }], [insert]);
    expect(await readExercises()).toEqual([{ ...squat, notes: "Use a belt" }]);
  });

  it.each([
    {
      name: "data that does not fit",
      bad: { ...putSquat, id: "bad", op_data: { name: "" } },
      code: "INVALID_DATA",
    },
    {
      name: "a value that Postgres cannot store",
      bad: { ...putSquat, id: "bad", op_data: { ...putSquat.op_data, name: "a\u0000b" } },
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
    const results = await upload([putSquat, bad], [deleteSquat]);
    expect(results).toMatchObject([
      {
        status: "fatal_error",
        requires_client_handling: false,
        failed_operation: { error_code: code, operation_index: 1 },
      },
      { status: "not_attempted" },
    ]);
    const { exercises, rejected_writes: rejected } = await readServer();
    expect(exercises).toEqual([]);
    expect(rejected).toMatchObject([{ error_code: code }]);
    expect(JSON.parse(rejected[0]?.operations ?? "")).toEqual([putSquat, bad]);
  });

  it("stay on the device while the database is down", async () => {
    const url = await servePostgres();
    const { engine, instanceId } = await openTestDatabase(url);
    app = createApp({ ...appParams, engine, instanceId });
    await stopPostgres(url);
    expect(await upload([putSquat], [deleteSquat])).toMatchObject([
      { status: "retryable_error" },
      { status: "not_attempted" },
    ]);
  });

  it.each([
    { name: "none", body: { transactions: [] } },
    { name: "more than 50", body: { transactions: Array(51).fill({ crud: [] }) } },
    { name: "something else", body: { changes: [] } },
  ])("are refused as a request when there are $name", async ({ body }) => {
    const response = await call({ path: "/api/data", body: JSON.stringify(body) });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: expect.any(String) });
  });
});

describe("import and export", () => {
  it.each(SNAPSHOT_FORMATS)("keeps every row through %s", async (format) => {
    const imported = await call({
      path: "/api/import",
      body: snapshotFile(format),
    });
    expect(await imported.json()).toEqual({ rows: 2 });
    const exported = await call({ path: `/api/export?format=${format}` });
    expect(readSnapshotFile(format, await exported.arrayBuffer())).toEqual(snapshot);
  });

  it.each([
    { name: "replaces rows with the same id", query: "", expected: "Squat" },
    { name: "can keep the rows that exist", query: "?existing=keep", expected: "Back squat" },
  ])("$name", async ({ query, expected }) => {
    await upload([putSquat, renameSquat]);
    await call({
      path: `/api/import${query}`,
      body: snapshotFile("jsonl"),
    });
    expect((await readExercises()).map((exercise) => exercise.name)).toEqual([expected]);
  });

  it("changes nothing when the file is not an archive", async () => {
    await upload([putSquat]);
    expect((await call({ path: "/api/import", body: "nonsense" })).status).toBe(400);
    expect(await readExercises()).toEqual([squat]);
  });
});

describe("openPostgres", () => {
  it("keeps the instance id across restarts", async () => {
    const url = await servePostgres();
    const first = await openTestDatabase(url);
    expect((await openTestDatabase(url)).instanceId).toBe(first.instanceId);
  });
});
