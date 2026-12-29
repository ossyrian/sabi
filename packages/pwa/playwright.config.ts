import { defineConfig, devices } from "@playwright/test";

const PREVIEW_URL = "http://localhost:4173";
const SYNC_TESTS = "**/sync.spec.ts";

const serverUrl = process.env["SABI_E2E_SERVER"];
const device = { ...devices["Pixel 7"], trace: "retain-on-failure" } as const;

export default defineConfig(
  serverUrl
    ? { testDir: "e2e", testMatch: SYNC_TESTS, use: { ...device, baseURL: serverUrl } }
    : {
        testDir: "e2e",
        testIgnore: SYNC_TESTS,
        use: { ...device, baseURL: PREVIEW_URL },
        webServer: {
          command: "pnpm build && pnpm preview --port 4173 --strictPort",
          url: PREVIEW_URL,
          reuseExistingServer: false,
        },
      },
);
