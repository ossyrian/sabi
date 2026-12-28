import { parse, type AST } from "svelte/compiler";

const LETTER = /\p{L}/u;
const TEXT_ATTRIBUTES = new Set([
  "alt",
  "aria-label",
  "confirmLabel",
  "label",
  "message",
  "placeholder",
  "title",
]);

type Node = { readonly type: string };

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && "type" in value;
}

function isText(node: Node): node is AST.Text {
  return node.type === "Text";
}

function isAttribute(node: Node): node is AST.Attribute {
  return node.type === "Attribute";
}

function collectTexts(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => collectTexts(item));
  if (!isNode(value)) return [];
  if (isText(value)) return LETTER.test(value.data) ? [value.data.trim()] : [];
  if (isAttribute(value) && !TEXT_ATTRIBUTES.has(value.name)) return [];
  return Object.values(value).flatMap((child) => collectTexts(child));
}

export function findHardCodedCopy(component: string): string[] {
  return collectTexts(parse(component, { modern: true }).fragment);
}
