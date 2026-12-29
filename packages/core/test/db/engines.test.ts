import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it, onTestFinished } from "vitest";

import { engine as openEngine } from "@sabi/core/db";
import { DatabaseUnavailableError, RejectedRowError } from "@sabi/core/errors";

import type { Engine } from "../../src/db/engines/base.ts";
import type { PostgresEngine } from "../../src/db/engines/postgres/base.ts";
import type { PowerSyncEngine } from "../../src/db/engines/powersync/base.ts";
import { createEngine as createPowerSyncEngine } from "../../src/db/engines/powersync/engine.ts";

import { benchPress, row, snapshot } from "../fixture.ts";
import { openTestPowerSync } from "../powersync.ts";

async function servePostgres(): Promise<{
  database: PGlite;
  server: PGLiteSocketServer;
  url: string;
}> {
  const database = new PGlite();
  const server = new PGLiteSocketServer({ db: database, port: 0 });
  await server.start();
  onTestFinished(async () => server.stop());
  return { database, server, url: `postgresql://postgres@${server.getServerConn()}/postgres` };
}

async function openPostgresDialect(
  options: Parameters<typeof openEngine>[0],
): Promise<PostgresEngine> {
  const engine = await openEngine(options);
  if (engine.dialect !== "postgres") {
    throw new Error(`expected a Postgres engine: got ${engine.dialect}`);
  }
  onTestFinished(async () => engine.close());
  return engine;
}

async function openPostgresEngine(): Promise<Engine> {
  const { url } = await servePostgres();
  return openPostgresDialect({ engine: "postgres", url });
}

const renamed = { ...benchPress, name: "Flat Press", notes: "Pause", variants: [] };

describe.each([
  { name: "the Postgres engine", open: openPostgresEngine },
  {
    name: "the local engine",
    open: async () => openPostgresDialect({ engine: "local", url: "memory://" }),
  },
  { name: "the PowerSync engine", open: async () => createPowerSyncEngine(openTestPowerSync()) },
])("$name", ({ open }) => {
  it.each([
    { existing: "replace", expected: benchPress },
    { existing: "keep", expected: renamed },
  ] as const)("can $existing a row that is stored", async ({ existing, expected }) => {
    const engine = await open();
    await engine.save({ snapshot: { ...snapshot, exercises: [renamed] }, existing: "replace" });
    await engine.save({ snapshot, existing });
    expect(await engine.load()).toEqual({ ...snapshot, exercises: [expected, row] });
  });

  it("stores more rows than fit in one statement", async () => {
    const engine = await open();
    const exercises = Array.from({ length: 1201 }, (_, index) => ({
      ...benchPress,
      id: `exercise-${String(index).padStart(4, "0")}`,
    }));
    await engine.save({ snapshot: { ...snapshot, exercises }, existing: "replace" });
    expect((await engine.load()).exercises).toEqual(exercises);
  });

  it("saves only the tables that it is given", async () => {
    const engine = await open();
    await engine.save({ snapshot, existing: "replace" });
    await engine.save({ snapshot: { exercises: [renamed] }, existing: "replace" });
    expect(await engine.load()).toEqual({ ...snapshot, exercises: [renamed, row] });
  });

  it("keeps nothing of a snapshot that fails", async () => {
    const engine = await open();
    const repeated = { ...snapshot, sets: [...snapshot.sets, ...snapshot.sets] };
    const saving = engine.save({ snapshot: repeated, existing: "replace" });
    await expect(saving).rejects.toThrow();
    expect((await engine.load()).exercises).toEqual([]);
  });
});

describe("a watched query", () => {
  it("shows a write that lands while the first rows are read", async () => {
    const engine = createPowerSyncEngine(openTestPowerSync());
    let hasWritten = false;
    let latest: readonly unknown[] = [];
    const stop = engine.watch({
      tables: ["exercises"],
      read: async (rows) => {
        const found = await rows.find({ table: "exercises" });
        if (!hasWritten) {
          hasWritten = true;
          await rows.insert({ table: "exercises", rows: [row] });
        }
        return found;
      },
      onResult: (found) => {
        latest = found;
      },
      onError: (error) => {
        throw error;
      },
    });
    onTestFinished(stop);
    await expect.poll(() => latest).toEqual([row]);
  });
});

describe("the rows of the app", () => {
  async function openWithSnapshot(): Promise<PowerSyncEngine> {
    const engine = createPowerSyncEngine(openTestPowerSync());
    await engine.save({ snapshot, existing: "replace" });
    return engine;
  }

  it.each([
    { name: "a value", where: { session_id: "logged", block_id: "upper-1" }, ids: ["set-1"] },
    { name: "an absent value", where: { completed_at: null }, ids: ["set-2"] },
    { name: "nothing", where: {}, ids: ["set-1", "set-2"] },
  ])("can be found by $name", async ({ where, ids }) => {
    const { rows } = await openWithSnapshot();
    const found = await rows.find({ table: "sets", where });
    expect(found.map(({ id }) => id)).toEqual(ids);
  });

  it("are sorted by name without regard to case", async () => {
    const { rows } = await openWithSnapshot();
    await rows.insert({ table: "exercises", rows: [{ ...row, id: "curl", name: "curl" }] });
    const found = await rows.find({ table: "exercises", orderBy: "name" });
    expect(found.map(({ id }) => id)).toEqual(["bench", "curl", "row"]);
  });

  it("change only where they match", async () => {
    const { rows } = await openWithSnapshot();
    const where = { id: "bench" };
    await rows.update({ table: "exercises", where, changes: { name: "Flat Press" } });
    expect(await rows.find({ table: "exercises" })).toEqual([
      { ...benchPress, name: "Flat Press" },
      row,
    ]);
    await rows.delete({ table: "exercises", where });
    expect(await rows.find({ table: "exercises" })).toEqual([row]);
  });

  it("are not deleted without a condition", async () => {
    const { rows } = await openWithSnapshot();
    await expect(rows.delete({ table: "exercises", where: {} })).rejects.toThrow();
    expect(await rows.find({ table: "exercises" })).toHaveLength(2);
  });

  it("give the history and the last performance", async () => {
    const { rows } = await openWithSnapshot();
    expect(await rows.findHistory()).toEqual([{ session: snapshot.sessions[0], setCount: 1 }]);
    const choice = { exercise_id: "bench", variant_id: "bench-barbell" };
    expect(await rows.findLastEntries(choice)).toEqual(snapshot.sets[0]?.entries);
    expect(await rows.findLastEntries({ ...choice, variant_id: null })).toEqual([]);
  });

  it("tell whether a variant is used", async () => {
    const { rows } = await openWithSnapshot();
    expect(await rows.isVariantUsed("bench-barbell")).toBe(true);
    expect(await rows.isVariantUsed("bench-dumbbell")).toBe(false);
  });
});

describe("the Postgres engine", () => {
  it("adopts a database from before there were migrations", async () => {
    const { database, url } = await servePostgres();
    await database.exec(`
      create table exercises (id text primary key, name text, notes text, variants jsonb,
        muscle_groups jsonb, created_at timestamptz, archived_at timestamptz);
      insert into exercises values ('bench', 'Bench Press', null,
        '${JSON.stringify(benchPress.variants)}', '${JSON.stringify(benchPress.muscle_groups)}',
        '${benchPress.created_at}', null);
      create publication powersync for table exercises;
      create table sabi_instance (id text not null,
        singleton boolean primary key default true check (singleton));
      insert into sabi_instance (id) values ('known');
    `);
    const engine = await openPostgresDialect({ engine: "postgres", url });
    expect(engine.instanceId).toBe("known");
    expect((await engine.load()).exercises).toEqual([benchPress]);
  });
});

describe("an error in a Postgres transaction", () => {
  it.each([
    { name: "a serialization failure", code: "40001", expected: DatabaseUnavailableError },
    { name: "a deadlock", code: "40P01", expected: DatabaseUnavailableError },
    { name: "a shutdown", code: "57P01", expected: DatabaseUnavailableError },
    { name: "too many connections", code: "53300", expected: DatabaseUnavailableError },
    { name: "a refused connection", code: "ECONNREFUSED", expected: DatabaseUnavailableError },
    { name: "a connection that ends", code: undefined, expected: DatabaseUnavailableError },
    { name: "a value that cannot be stored", code: "22P05", expected: RejectedRowError },
    { name: "a broken constraint", code: "23P01", expected: RejectedRowError },
    { name: "a missing column", code: "42703", expected: RejectedRowError },
    { name: "an internal error", code: "XX000", expected: RejectedRowError },
  ])("is a $expected.name for $name", async ({ code, expected }) => {
    const engine = await openPostgresDialect({ engine: "local", url: "memory://" });
    const cause = Object.assign(new Error("failed"), { code });
    const failing = engine.transaction(async () => {
      throw new DrizzleQueryError("select", [], cause);
    });
    await expect(failing).rejects.toBeInstanceOf(expected);
  });

  it("is a DatabaseUnavailableError when the server is gone", async () => {
    const { server, url } = await servePostgres();
    const engine = await openPostgresDialect({ engine: "postgres", url });
    await server.stop();
    const failing = engine.transaction(async (rows) => rows.delete({ table: "sets", id: "x" }));
    await expect(failing).rejects.toBeInstanceOf(DatabaseUnavailableError);
  });

  it("stays the same when it does not come from the database", async () => {
    const engine = await openPostgresDialect({ engine: "local", url: "memory://" });
    const bug = new TypeError("a bug");
    const failing = engine.transaction(async () => {
      throw bug;
    });
    await expect(failing).rejects.toBe(bug);
  });
});

describe("rejected writes", () => {
  it("are stored beside the training data until they are deleted", async () => {
    const { database, url } = await servePostgres();
    const engine = await openPostgresDialect({ engine: "postgres", url });
    const rejected = {
      id: "rejected",
      error_code: "INVALID_DATA",
      message: "must be string",
      operations: "[]",
      rejected_at: benchPress.created_at,
    };
    const listIds = async (): Promise<unknown[]> =>
      (await database.query("select id from rejected_writes")).rows;
    await engine.addRejectedWrite(rejected);
    expect(await listIds()).toEqual([{ id: "rejected" }]);
    expect(await engine.load()).not.toHaveProperty("rejected_writes");
    await engine.transaction(async (rows) =>
      rows.delete({ table: "rejected_writes", id: "rejected" }),
    );
    expect(await listIds()).toEqual([]);
  });
});
