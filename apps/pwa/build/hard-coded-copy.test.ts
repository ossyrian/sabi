import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { findHardCodedCopy } from "./hard-coded-copy.ts";

const ROOT = join(import.meta.dirname, "..");

describe("findHardCodedCopy", () => {
  it.each([
    { name: "text", markup: "<h1>Programs</h1>", expected: ["Programs"] },
    { name: "text beside a value", markup: "<p>Resume {name}</p>", expected: ["Resume"] },
    { name: "text in a block", markup: "{#if a}<p>Yes</p>{:else}No{/if}", expected: ["Yes", "No"] },
    {
      name: "text in an attribute",
      markup: '<input placeholder="Search" />',
      expected: ["Search"],
    },
    { name: "copy", markup: "<h1 title={copy.a}>{copy.b({ n: 1 })}</h1>", expected: [] },
    { name: "code", markup: '<b class="row" onclick={() => go()}>✕</b>', expected: [] },
  ])("reads $name", ({ markup, expected }) => {
    expect(findHardCodedCopy(markup)).toEqual(expected);
  });

  it.each(globSync("src/**/*.svelte", { cwd: ROOT }))("finds none in %s", (file) => {
    expect(findHardCodedCopy(readFileSync(join(ROOT, file), "utf8"))).toEqual([]);
  });
});
