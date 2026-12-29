import { parse } from "yaml";
import Type from "typebox";
import { Value } from "typebox/value";

const PLACEHOLDER = /(?<!\$)\{(\w+)\}/g;

const copySchema = Type.Record(
  Type.String({ pattern: "^[a-z][a-z0-9_]*$" }),
  Type.String({ pattern: "\\S" }),
  { additionalProperties: false },
);

export type Copy = ReadonlyMap<string, string>;

export function readCopy(yaml: string): Copy {
  return new Map(Object.entries(Value.Parse(copySchema, parse(yaml))));
}

function compileText(key: string, text: string): string {
  const names = new Set([...text.matchAll(PLACEHOLDER)].map(([, name]) => name));
  if (names.size === 0) {
    return `export const ${key} = ${JSON.stringify(text)};\n`;
  }
  const fields = [...names].map((name) => `readonly ${name}: string | number`).join("; ");
  const template = text
    .replaceAll(/[\\`]|\$(?=\{)/g, "\\$&")
    .replaceAll(/(?<!\$)\{(\w+)\}/g, "${values.$1}");
  return `export function ${key}(values: { ${fields} }): string {\n  return \`${template}\`;\n}\n`;
}

export function compileCopy(copy: Copy): string {
  return [...copy].map(([key, text]) => compileText(key, text)).join("");
}
