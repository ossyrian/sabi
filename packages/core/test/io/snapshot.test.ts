import { strToU8 } from "fflate";
import { describe, expect, it } from "vitest";

import { SNAPSHOT_FORMAT_DETAILS, SNAPSHOT_FORMATS, unmarshalSnapshot } from "@sabi/core";

import { snapshot } from "../snapshot-fixture.ts";

describe.each(SNAPSHOT_FORMATS)("a snapshot as %s", (format) => {
  const { codec } = SNAPSHOT_FORMAT_DETAILS[format];

  it("keeps every row", () => {
    expect(codec.unmarshal(codec.marshal(snapshot))).toEqual({ ok: true, value: snapshot });
  });

  it("is recognized by its content", () => {
    expect(unmarshalSnapshot(codec.marshal(snapshot))).toEqual({ ok: true, value: snapshot });
  });

  it.each(["hello", ""])("is not read from %j", (text) => {
    expect(codec.unmarshal(strToU8(text)).ok).toBe(false);
  });
});

describe("a snapshot as JSON Lines", () => {
  it.each([
    { name: "a newer version", text: '{"sabi_archive":999}\n' },
    {
      name: "a row that does not fit its table",
      text: '{"sabi_archive":1}\n{"table":"exercises","row":{"id":"x"}}\n',
    },
    {
      name: "an unknown table",
      text: '{"sabi_archive":1}\n{"table":"bodyweight","row":{"id":"x"}}\n',
    },
  ])("rejects $name", ({ text }) => {
    expect(SNAPSHOT_FORMAT_DETAILS.jsonl.codec.unmarshal(strToU8(text)).ok).toBe(false);
  });
});
