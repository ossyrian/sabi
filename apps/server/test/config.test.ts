import { describe, expect, it } from "vitest";

import { loadConfig } from "../src/config.ts";

const environment = {
  DATABASE_URL: "postgresql://localhost/sabi",
  SABI_ACCESS_TOKEN: "a-long-enough-access-token",
  SABI_SYNC_SECRET: "0".repeat(64),
  POWERSYNC_URL: "http://powersync:8080",
};

describe("loadConfig", () => {
  it("reads the port as a number", () => {
    expect(loadConfig({ ...environment, PORT: "9000" }).port).toBe(9000);
  });

  it.each([
    { name: "a missing database", changes: { DATABASE_URL: undefined } },
    { name: "a short access token", changes: { SABI_ACCESS_TOKEN: "hunter2" } },
    { name: "a short sync secret", changes: { SABI_SYNC_SECRET: "hunter2" } },
    { name: "a PowerSync address that is not a URL", changes: { POWERSYNC_URL: "powersync" } },
    { name: "a port that is not a number", changes: { PORT: "web" } },
  ])("rejects $name", ({ changes }) => {
    expect(() => loadConfig({ ...environment, ...changes })).toThrow(/invalid configuration/);
  });

  it("does not repeat a secret in the error", () => {
    expect(() => loadConfig({ ...environment, SABI_ACCESS_TOKEN: "hunter2" })).toThrow(
      expect.not.objectContaining({ message: expect.stringContaining("hunter2") }),
    );
  });
});
