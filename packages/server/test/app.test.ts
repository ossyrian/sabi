import { execFile } from "node:child_process";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { serve } from "@hono/node-server";
import { csv } from "@sabi/core/codecs/csv";
import { jsonl } from "@sabi/core/codecs/jsonl";
import { benchPress, row, snapshot } from "@sabi/core/fixture";
import { hc, parseResponse } from "hono/client";
import { decode, sign } from "hono/jwt";
import { Value } from "typebox/value";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { createApp, type AppType } from "../src/app.ts";
import { config } from "../src/config.ts";
import type { Change, TransactionResult } from "../src/schemas/data.ts";
import type { Store } from "../src/store/index.ts";

const now = Math.floor(Date.now() / 1000);
const claims = { sub: "someone", aud: "sabi-api", exp: now + 60 };
const ACCESS_TOKEN = await sign(claims, config.SABI_ACCESS_SECRET, "HS256");

const { id, notes: _notes, archived_at: _archivedAt, ...stored } = benchPress;

const putBench: Change = {
  op: "PUT",
  table: "exercises",
  id,
  op_data: {
    ...stored,
    variants: JSON.stringify(stored.variants),
    muscle_groups: JSON.stringify(stored.muscle_groups),
  },
};
const renameBench: Change = {
  op: "PATCH",
  table: "exercises",
  id,
  op_data: { name: "Flat Press", notes: "Pause" },
};
const deleteBench: Change = { op: "DELETE", table: "exercises", id };
const renamed = { ...benchPress, name: "Flat Press", notes: "Pause" };

let store: Store;
let app: AppType;

beforeEach(async () => {
  vi.resetModules();
  const { createStore } = await import("../src/store/index.ts");
  store = await createStore({ engine: "local", url: "memory://" });
  app = createApp({ config, store });
  onTestFinished(async () => store.close());
});

function openApi() {
  const headers = { authorization: `Bearer ${ACCESS_TOKEN}` };
  return hc<AppType>("http://sabi.test", { headers, fetch: app.request }).api;
}

async function upload(...transactions: Change[][]): Promise<TransactionResult[]> {
  const json = { transactions: transactions.map((crud) => ({ crud })) };
  return (await parseResponse(openApi().data.$post({ json }))).results;
}

describe("access", () => {
  it.each([
    { name: "no signature of this server", token: sign(claims, "b".repeat(64), "HS256") },
    {
      name: "an expiry in the past",
      token: sign({ ...claims, exp: now - 60 }, config.SABI_ACCESS_SECRET, "HS256"),
    },
    {
      name: "another purpose",
      token: sign({ ...claims, aud: "sabi" }, config.SABI_ACCESS_SECRET, "HS256"),
    },
  ])("is refused with a token that has $name", async ({ token }) => {
    const headers = { authorization: `Bearer ${await token}` };
    expect((await app.request("/api/credentials", { headers })).status).toBe(401);
  });

  it("is refused without a token", async () => {
    expect((await app.request("/api/credentials")).status).toBe(401);
  });

  it("is given with a token from create-access-token", async () => {
    const script = fileURLToPath(new URL("../src/create-access-token.ts", import.meta.url));
    const { stdout } = await promisify(execFile)(process.execPath, [script]);
    const headers = { authorization: `Bearer ${stdout.trim()}` };
    expect((await app.request("/api/credentials", { headers })).status).toBe(200);
  });

  it("gives a device a token for the sync service", async () => {
    const { token } = await parseResponse(openApi().credentials.$get());
    expect(decode(token).payload).toMatchObject({ aud: "sabi", sub: "someone" });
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
    expect((await store.load()).exercises).toEqual(expected);
  });

  it("keep what another device changed in columns that a repeated insert leaves out", async () => {
    await upload([putBench], [{ ...renameBench, op_data: { notes: "Pause" } }], [putBench]);
    expect((await store.load()).exercises).toEqual([{ ...benchPress, notes: "Pause" }]);
  });

  it.each([
    {
      name: "data that does not fit",
      bad: { ...putBench, id: "bad", op_data: { name: "" } },
    },
    {
      name: "a value that Postgres cannot store",
      bad: { ...putBench, id: "bad", op_data: { ...putBench.op_data, name: "a\u0000b" } },
    },
    {
      name: "a table it does not know",
      bad: { op: "PUT", table: "from_a_newer_app", id: "bad", op_data: {} },
    },
    {
      name: "a table of its own",
      bad: { op: "DELETE", table: "sabi_instance", id: "bad" },
    },
  ] as const)("are rejected whole because of $name", async ({ bad }) => {
    const results = await upload([putBench, bad], [deleteBench]);
    expect(results).toMatchObject([
      {
        status: "fatal_error",
        requires_client_handling: false,
        failed_operation: { error_code: "INVALID_DATA", operation_index: 1 },
      },
      { status: "not_attempted" },
    ]);
    expect((await store.load()).exercises).toEqual([]);
  });

  it("can dismiss a rejected write", async () => {
    const dismissal: Change = { op: "DELETE", table: "rejected_writes", id: "rejected" };
    expect(await upload([dismissal])).toEqual([{ status: "success" }]);
  });

  it("are refused as a request when they are something else", async () => {
    const response = await openApi().data.$post({ json: { transactions: [] } });
    expect(response.status).toBe(400);
    expect(await response.text()).toMatch(/transactions/);
  });
});

describe("import and export", () => {
  it.each([
    { name: "replaces rows with the same id", existing: "replace", expected: benchPress },
    { name: "can keep the rows that exist", existing: "keep", expected: renamed },
  ] as const)("$name", async ({ existing, expected }) => {
    await upload([putBench, renameBench]);
    const file = new File([new Uint8Array(Value.Encode(jsonl, snapshot))], "sabi.jsonl");
    const imported = await parseResponse(openApi().import.$post({ form: { file, existing } }));
    expect(imported).toEqual({ rows: Object.values(snapshot).flat().length });
    expect((await store.load()).exercises).toEqual([expected, row]);
  });

  it.each([
    { format: "csv", codec: csv },
    { format: "jsonl", codec: jsonl },
  ] as const)("imports and exports every row as $format", async ({ format, codec }) => {
    const file = new File([new Uint8Array(Value.Encode(codec, snapshot))], "sabi");
    expect((await openApi().import.$post({ form: { file } })).status).toBe(200);
    const exported = await openApi().export.$get({ query: { format } });
    const content = new Uint8Array(await exported.arrayBuffer());
    expect(Value.Decode(codec, content)).toEqual(snapshot);
  });

  it("refuses a format that it does not know", async () => {
    const headers = { authorization: `Bearer ${ACCESS_TOKEN}` };
    expect((await app.request("/api/export?format=xml", { headers })).status).toBe(400);
  });

  it("changes nothing when the file is not an archive", async () => {
    await upload([putBench]);
    const file = new File(["nonsense"], "sabi.jsonl");
    expect((await openApi().import.$post({ form: { file } })).status).toBe(400);
    expect((await store.load()).exercises).toEqual([benchPress]);
  });
});

describe("the PowerSync proxy", () => {
  it("forwards a request without its own path", async () => {
    const powerSync = serve({
      port: 0,
      fetch: (request) => new Response(new URL(request.url).pathname + new URL(request.url).search),
    });
    onTestFinished(() => {
      powerSync.close();
    });
    await once(powerSync, "listening");
    const { port } = powerSync.address() as AddressInfo;
    app = createApp({ config: { ...config, POWERSYNC_URL: `http://localhost:${port}` }, store });
    const response = await app.request("/powersync/sync/stream?a=b%20c");
    expect(await response.text()).toBe("/sync/stream?a=b%20c");
  });
});
