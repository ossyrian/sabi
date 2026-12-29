import { parse, type AST } from "svelte/compiler";
import Type, { type Static } from "typebox";
import { Value } from "typebox/value";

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

const nodeSchema = Type.Object({ type: Type.String() });

type Node = Static<typeof nodeSchema>;

function isText(node: Node): node is AST.Text {
  return node.type === "Text";
}

function isAttribute(node: Node): node is AST.Attribute {
  return node.type === "Attribute";
}

function isHiddenAttribute(node: Node): boolean {
  return isAttribute(node) && !TEXT_ATTRIBUTES.has(node.name);
}

function collectFromChildren(node: Node): string[] {
  return isHiddenAttribute(node) ? [] : Object.values(node).flatMap(collectTexts);
}

function collectFromNode(node: Node): string[] {
  return isText(node)
    ? [node.data.trim()].filter((text) => LETTER.test(text))
    : collectFromChildren(node);
}

function collectFromValue(value: unknown): string[] {
  return Value.Check(nodeSchema, value) ? collectFromNode(value) : [];
}

function collectTexts(value: unknown): string[] {
  return Array.isArray(value) ? value.flatMap(collectTexts) : collectFromValue(value);
}

export function findHardCodedCopy(component: string): string[] {
  return collectTexts(parse(component, { modern: true }).fragment);
}
