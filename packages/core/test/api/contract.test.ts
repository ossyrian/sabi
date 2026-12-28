import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  API_ROUTES,
  API_VERSION,
  credentialsSchema,
  exportQuerySchema,
  importQuerySchema,
  importResponseSchema,
  messageResponseSchema,
  transactionBatchResponseSchema,
  transactionBatchSchema,
} from "@sabi/core";

const CONTRACT = new URL(`contract-v${API_VERSION}.json`, import.meta.url);
const current = {
  API_ROUTES,
  credentialsSchema,
  exportQuerySchema,
  importQuerySchema,
  importResponseSchema,
  messageResponseSchema,
  transactionBatchResponseSchema,
  transactionBatchSchema,
};

describe("the HTTP API", () => {
  it("raises API_VERSION and records a new contract when a message changes", () => {
    const recorded: unknown = existsSync(CONTRACT)
      ? JSON.parse(readFileSync(CONTRACT, "utf8"))
      : `write the schemas to ${CONTRACT.pathname}`;
    expect(JSON.parse(JSON.stringify(current))).toEqual(recorded);
  });
});
