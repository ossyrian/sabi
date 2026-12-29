import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { API_ROUTES } from "@sabi/core/api/routes";
import { credentialsSchema } from "@sabi/core/api/schemas/credentials";
import {
  transactionBatchResponseSchema,
  transactionBatchSchema,
} from "@sabi/core/api/schemas/data";
import { exportQuerySchema } from "@sabi/core/api/schemas/export";
import { importQuerySchema, importResponseSchema } from "@sabi/core/api/schemas/import";
import { messageResponseSchema } from "@sabi/core/api/schemas/message";
import { API_VERSION } from "@sabi/core/api/version";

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
    const recorded: unknown = JSON.parse(readFileSync(CONTRACT, "utf8"));
    expect(JSON.parse(JSON.stringify(current))).toEqual(recorded);
  });
});
