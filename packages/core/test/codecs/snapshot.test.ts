import { strFromU8, strToU8 } from "fflate";
import { Value } from "typebox/value";
import { describe, expect, it } from "vitest";

import { csv } from "@sabi/core/codecs/csv";
import { jsonl } from "@sabi/core/codecs/jsonl";

import { benchPress, row, snapshot } from "../fixture.ts";

describe.each([
  { format: "CSV", codec: csv },
  { format: "JSON Lines", codec: jsonl },
])("a snapshot as $format", ({ codec }) => {
  it.each([
    { name: "every row", exercises: [benchPress, row] },
    { name: "text that looks like another type", exercises: [{ ...row, notes: "null" }] },
    { name: "an empty table", exercises: [] },
  ])("keeps $name", ({ exercises }) => {
    const changed = { ...snapshot, exercises };
    const file = Value.Encode(codec, changed);
    expect(Value.Decode(codec, file)).toEqual(changed);
  });
});

describe("a JSON Lines snapshot", () => {
  const HEADER = '{"sabi_archive":1}';
  const written = strFromU8(Value.Encode(jsonl, snapshot));

  it("holds nested values, not JSON inside a string", () => {
    expect(written).toContain(JSON.stringify({ table: "exercises", row: benchPress }));
  });

  it("reads a missing optional value as absent", () => {
    const { notes: _notes, archived_at: _archivedAt, ...stored } = benchPress;
    const text = `${HEADER}\n${JSON.stringify({ table: "exercises", row: stored })}`;
    expect(Value.Decode(jsonl, strToU8(text)).exercises).toEqual([benchPress]);
  });

  it("ignores the rejected writes that an older file can hold", () => {
    const text = `${written}{"table":"rejected_writes","row":{"id":"x"}}\n`;
    expect(Value.Decode(jsonl, strToU8(text))).toEqual(snapshot);
  });

  it.each([
    { name: "an empty file", text: "" },
    { name: "a newer version", text: '{"sabi_archive":999}' },
    { name: "an unknown table", text: `${HEADER}\n{"table":"bodyweight","row":{"id":"x"}}` },
    { name: "a single set with two entries", text: written.replace('"multi"', '"single"') },
    { name: "a multi set with one entry", text: written.replace('"single"', '"multi"') },
  ])("rejects $name", ({ text }) => {
    expect(() => Value.Decode(jsonl, strToU8(text))).toThrow();
  });
});
