import { inspect } from "node:util";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Config } from "../src/config.ts";

async function importConfig(): Promise<Config> {
  vi.resetModules();
  return (await import("../src/config.ts")).config;
}

beforeEach(() => {
  vi.stubEnv("DATABASE_ENGINE", "postgres");
  vi.stubEnv("DATABASE_URL", "postgresql://localhost/sabi");
  vi.stubEnv("SABI_ACCESS_TOKEN", "a-long-enough-access-token");
  vi.stubEnv("SABI_SYNC_SECRET", "0".repeat(64));
  vi.stubEnv("POWERSYNC_URL", "http://powersync:8080");
  return () => {
    vi.unstubAllEnvs();
  };
});

describe("config", () => {
  it("reads the port as a number", async () => {
    vi.stubEnv("PORT", "9000");
    expect((await importConfig()).PORT).toBe(9000);
  });

  it.each([
    { name: "a missing database", variable: "DATABASE_URL", value: undefined },
    { name: "a database engine it does not know", variable: "DATABASE_ENGINE", value: "hunter2" },
    { name: "a short access token", variable: "SABI_ACCESS_TOKEN", value: "hunter2" },
    { name: "a short sync secret", variable: "SABI_SYNC_SECRET", value: "hunter2" },
  ])("rejects $name without printing a value", async ({ variable, value }) => {
    vi.stubEnv(variable, value);
    const error: unknown = await importConfig().catch((thrown: unknown) => thrown);
    const printed = inspect(error, { depth: null });
    expect(printed).toContain(`/${variable}`.slice(1));
    expect(printed).not.toMatch(/hunter2|a-long-enough-access-token/);
  });
});
