import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PowerSyncDatabase } from "@powersync/node";
import { describe, expect, it, onTestFinished } from "vitest";

import { loadSnapshot, saveSnapshot, type Engine } from "@sabi/core";
import { openPostgres } from "@sabi/core/postgres";

import { powerSyncSchema } from "../../src/db/engines/powersync/schema.ts";
import { PowerSyncEngine } from "../../src/db/engines/powersync/engine.ts";
import { benchPress, row, snapshot } from "../snapshot-fixture.ts";

async function openPostgresEngine(): Promise<Engine> {
  const server = new PGLiteSocketServer({ db: new PGlite(), port: 0 });
  await server.start();
  const { engine, close } = await openPostgres(
    `postgresql://postgres@${server.getServerConn()}/postgres`,
  );
  onTestFinished(async () => {
    await close();
    await server.stop();
  });
  return engine;
}

async function openPowerSyncEngine(): Promise<Engine> {
  const database = new PowerSyncDatabase({
    schema: powerSyncSchema,
    database: {
      dbFilename: "engine.db",
      dbLocation: mkdtempSync(join(tmpdir(), "sabi-")),
      implementation: { type: "node:sqlite" },
    },
  });
  onTestFinished(async () => database.close());
  return new PowerSyncEngine(database);
}

const renamed = { ...benchPress, name: "Flat Press" };

describe.each([
  { name: "the Postgres engine", open: openPostgresEngine },
  { name: "the PowerSync engine", open: openPowerSyncEngine },
])("$name", ({ open }) => {
  it("restores a snapshot that it stored", async () => {
    const engine = await open();
    await saveSnapshot({ engine, snapshot, existing: "replace" });
    expect(await loadSnapshot(engine)).toEqual(snapshot);
  });

  it.each([
    { existing: "replace", expected: renamed },
    { existing: "keep", expected: benchPress },
  ] as const)("can $existing a row that is stored", async ({ existing, expected }) => {
    const engine = await open();
    await engine.transaction(async (transaction) => {
      await transaction.write({ table: "exercises", rows: [benchPress], existing: "replace" });
      await transaction.write({ table: "exercises", rows: [renamed, row], existing });
    });
    const stored = await engine.read({ table: "exercises" });
    expect(stored).toEqual([expected, row]);
  });

  it("updates only the given columns, and only in one row", async () => {
    const engine = await open();
    await engine.transaction(async (transaction) => {
      const rows = [benchPress, row];
      await transaction.write({ table: "exercises", rows, existing: "replace" });
      const changes = { name: "Flat Press", variants: [] };
      await transaction.update({ table: "exercises", id: "bench", changes });
      await transaction.update({ table: "exercises", id: "bench", changes: {} });
      await transaction.update({ table: "exercises", id: "missing", changes });
    });
    const stored = await engine.read({ table: "exercises" });
    expect(stored).toEqual([{ ...renamed, variants: [] }, row]);
  });

  it("deletes one row", async () => {
    const engine = await open();
    await engine.transaction(async (transaction) => {
      const rows = [benchPress, row];
      await transaction.write({ table: "exercises", rows, existing: "replace" });
      await transaction.delete({ table: "exercises", where: { id: "bench" } });
    });
    const stored = await engine.read({ table: "exercises" });
    expect(stored).toEqual([row]);
  });

  it.each([
    { name: "a value", where: { session_id: "logged", block_id: "upper-1" }, expected: ["set-1"] },
    { name: "an absent value", where: { completed_at: null }, expected: ["set-2"] },
    { name: "no row", where: { session_id: "other" }, expected: [] },
    { name: "every row", where: {}, expected: ["set-1", "set-2"] },
  ])("reads and deletes the rows that match $name", async ({ where, expected }) => {
    const matched: readonly string[] = expected;
    const engine = await open();
    await saveSnapshot({ engine, snapshot, existing: "replace" });
    const matching = await engine.read({ table: "sets", where });
    expect(matching.map(({ id }) => id)).toEqual(expected);
    await engine.delete({ table: "sets", where });
    const left = await engine.read({ table: "sets" });
    expect(left).toEqual(snapshot.sets.filter(({ id }) => !matched.includes(id)));
  });

  it("keeps nothing of a write that fails", async () => {
    const engine = await open();
    const write = engine.transaction(async (transaction) => {
      await transaction.write({ table: "exercises", rows: [row], existing: "replace" });
      throw new Error("stop");
    });
    await expect(write).rejects.toThrow("stop");
    expect(await engine.read({ table: "exercises" })).toEqual([]);
  });
});
