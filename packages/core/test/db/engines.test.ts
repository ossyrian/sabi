import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { describe, expect, it, onTestFinished } from "vitest";

import type { Engine } from "@sabi/core/db/engine";
import { openPostgres } from "@sabi/core/postgres";
import { createPowerSyncEngine } from "@sabi/core/powersync";
import { exercises } from "@sabi/core/powersync/tables";

import { benchPress, row, snapshot } from "../fixture.ts";
import { openTestPowerSync } from "./powersync.ts";

async function servePostgres(): Promise<{ database: PGlite; url: string }> {
  const database = new PGlite();
  const server = new PGLiteSocketServer({ db: database, port: 0 });
  await server.start();
  onTestFinished(async () => server.stop());
  return { database, url: `postgresql://postgres@${server.getServerConn()}/postgres` };
}

async function openPostgresEngine(): Promise<Engine> {
  const { url } = await servePostgres();
  const engine = await openPostgres(url);
  onTestFinished(async () => engine.close());
  return engine;
}

const renamed = { ...benchPress, name: "Flat Press", notes: "Pause", variants: [] };

describe.each([
  { name: "the Postgres engine", open: openPostgresEngine },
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
    const { database } = engine;
    const query = database.select().from(exercises);
    let hasWritten = false;
    let latest: readonly unknown[] = [];
    const stop = engine.watch({
      query: {
        toSQL: () => query.toSQL(),
        execute: async () => {
          const rows = await query;
          if (!hasWritten) {
            hasWritten = true;
            await database.insert(exercises).values(row);
          }
          return rows;
        },
      },
      onRows: (rows) => {
        latest = rows;
      },
      onError: (error) => {
        throw error;
      },
    });
    onTestFinished(stop);
    await expect.poll(() => latest).toEqual([row]);
  });
});

describe("openPostgres", () => {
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
    const engine = await openPostgres(url);
    onTestFinished(async () => engine.close());
    expect(engine.instanceId).toBe("known");
    expect((await engine.load()).exercises).toEqual([benchPress]);
  });
});
