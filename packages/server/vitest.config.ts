import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      DATABASE_ENGINE: "local",
      DATABASE_URL: "memory://",
      SABI_ACCESS_SECRET: "a".repeat(64),
      SABI_SYNC_SECRET: "0".repeat(64),
      POWERSYNC_URL: "http://powersync.invalid",
      SABI_WEB_ROOT: "no-web-app",
    },
  },
});
