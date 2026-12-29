import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { compileCopy, readCopy, type Copy } from "./copy-module.ts";

export const COPY_FILE = fileURLToPath(new URL("../copy.yaml", import.meta.url));
const MODULE_FILE = fileURLToPath(new URL("../src/copy.generated.ts", import.meta.url));

export function generateCopy(): Copy {
  const copy = readCopy(readFileSync(COPY_FILE, "utf8"));
  writeFileSync(MODULE_FILE, compileCopy(copy));
  return copy;
}

if (import.meta.main) {
  generateCopy();
}
