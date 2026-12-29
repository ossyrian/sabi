import { strFromU8, strToU8 } from "fflate";
import { Value } from "typebox/value";
import { describe, expect, it } from "vitest";

import {
  readSnapshotFile,
  SNAPSHOT_FORMAT_DETAILS,
  SNAPSHOT_FORMATS,
} from "@sabi/core/snapshot/formats";

import { benchPress, row, snapshot } from "../fixture.ts";

describe.each(SNAPSHOT_FORMATS)("a snapshot as %s", (format) => {
  it.each([
    { name: "every row", exercises: [benchPress, row] },
    { name: "text that looks like another type", exercises: [{ ...row, notes: "null" }] },
    { name: "an empty table", exercises: [] },
  ])("keeps $name", ({ exercises }) => {
    const changed = { ...snapshot, exercises };
    const file = Value.Encode(SNAPSHOT_FORMAT_DETAILS[format].codec, changed);
    expect(readSnapshotFile(file)).toEqual(changed);
  });
});

describe("a snapshot as JSON Lines", () => {
  const HEADER = '{"sabi_archive":1}';
  const written = strFromU8(Value.Encode(SNAPSHOT_FORMAT_DETAILS.jsonl.codec, snapshot));

  it("holds nested values, not JSON inside a string", () => {
    expect(written).toContain(JSON.stringify({ table: "exercises", row: benchPress }));
  });

  it("reads a missing optional value as absent", () => {
    const { notes: _notes, archived_at: _archivedAt, ...stored } = benchPress;
    const text = `${HEADER}\n${JSON.stringify({ table: "exercises", row: stored })}`;
    expect(readSnapshotFile(strToU8(text)).exercises).toEqual([benchPress]);
  });

  it.each([
    { name: "an empty file", text: "" },
    { name: "a newer version", text: '{"sabi_archive":999}' },
    { name: "an unknown table", text: `${HEADER}\n{"table":"bodyweight","row":{"id":"x"}}` },
    { name: "a single set with two entries", text: written.replace('"multi"', '"single"') },
    { name: "a multi set with one entry", text: written.replace('"single"', '"multi"') },
  ])("rejects $name", ({ text }) => {
    expect(() => readSnapshotFile(strToU8(text))).toThrow();
  });
});
