import { describe, expect, it } from "vitest";

import { rows } from "@sabi/core";

import { benchPress, snapshot } from "../snapshot-fixture.ts";

describe("table rows", () => {
  it("survive storage as flat cells", () => {
    expect(rows.decode("exercises", rows.encode("exercises", benchPress))).toEqual(benchPress);
  });

  it("read a missing cell as absent", () => {
    const {
      notes: _notes,
      archived_at: _archivedAt,
      ...cells
    } = rows.encode("exercises", benchPress);
    expect(rows.decode("exercises", cells)).toEqual(benchPress);
  });

  it("read a Postgres timestamp as the same instant", () => {
    const cells = {
      ...rows.encode("exercises", benchPress),
      created_at: "2026-01-05 09:00:00.000000Z",
    };
    expect(rows.decode("exercises", cells)).toEqual(benchPress);
  });

  it.each([
    { name: "a single set with two entries", type: "single", from: 1 },
    { name: "a multi set with one entry", type: "multi", from: 0 },
  ])("reject $name", ({ type, from }) => {
    const set = snapshot.sets[from];
    if (!set) throw new Error("missing fixture set");
    expect(() => rows.decode("sets", { ...rows.encode("sets", set), type })).toThrow();
  });
});

describe("decodeChanges", () => {
  it("keeps only the changed columns", () => {
    expect(rows.decodeChanges("exercises", { name: "Press", variants: "[]" })).toEqual({
      name: "Press",
      variants: [],
    });
  });

  it.each([
    { name: "an unknown column", changes: { owner: "me" } },
    { name: "a value of the wrong shape", changes: { variants: '{"a":1}' } },
    { name: "an empty name", changes: { name: "" } },
  ])("rejects $name", ({ changes }) => {
    expect(() => rows.decodeChanges("exercises", changes)).toThrow();
  });
});
