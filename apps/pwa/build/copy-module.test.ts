import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { compileCopy, readCopy } from "./copy-module.ts";

const ROOT = join(import.meta.dirname, "..");

describe("compileCopy", () => {
  it.each([
    {
      name: "a plain text",
      yaml: "home_title: Programs",
      expected: 'export const home_title = "Programs";',
    },
    {
      name: "a text with values",
      yaml: 'home_sets: "{done} of {total}, {done}"',
      expected:
        "export function home_sets(values: { readonly done: string | number; readonly total: string | number }): string {\n  return `${values.done} of ${values.total}, ${values.done}`;\n}",
    },
    {
      name: "a text that looks like code",
      yaml: "home_odd: 'a `b` ${c} \\ {name}'",
      expected:
        "export function home_odd(values: { readonly name: string | number }): string {\n  return `a \\`b\\` \\${c} \\\\ ${values.name}`;\n}",
    },
  ])("writes $name", ({ yaml, expected }) => {
    expect(compileCopy(readCopy(yaml)).trim()).toBe(expected);
  });
});

describe("readCopy", () => {
  it.each([
    { name: "a nested map", yaml: "home:\n  title: Programs" },
    { name: "a number", yaml: "home_count: 3" },
    { name: "an empty text", yaml: "home_title: ''" },
    { name: "a key used twice", yaml: "home_title: A\nhome_title: B" },
    { name: "a key that is not lower case with underscores", yaml: "homeTitle: A" },
  ])("rejects $name", ({ yaml }) => {
    expect(() => readCopy(yaml)).toThrow();
  });
});

describe("copy.yaml", () => {
  it("has no text that the app does not use", () => {
    const files = readdirSync(join(ROOT, "src"), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(svelte|ts)$/.test(file) && !file.endsWith("copy.generated.ts"))
      .map((file) => join("src", file));
    const code = [...files, "index.html", "vite.config.ts"]
      .map((file) => readFileSync(join(ROOT, file), "utf8"))
      .join("\n");
    const copy = readCopy(readFileSync(join(ROOT, "copy.yaml"), "utf8"));
    const unused = [...copy.keys()].filter((key) => !new RegExp(`\\b${key}\\b`).test(code));
    expect(unused).toEqual([]);
  });
});
