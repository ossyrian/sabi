import { expect, test, type Page } from "@playwright/test";

import * as copy from "../src/copy.generated.ts";
import { createPushProgram, doneButton, endSession, startPush } from "./gym.ts";

const ACCESS_TOKEN = process.env["SABI_E2E_TOKEN"] ?? "";

test.beforeAll(async ({ request, baseURL }) => {
  const response = await request.get(`${baseURL}/api/export?format=jsonl`, {
    headers: { authorization: `Bearer ${ACCESS_TOKEN}` },
  });
  if (!response.ok()) throw new Error(`set SABI_E2E_TOKEN: the server said ${response.status()}`);
  const [, ...rows] = (await response.text()).trim().split("\n");
  if (rows.length > 0) throw new Error(`use an empty server: this one has ${rows.length} rows`);
});

async function connect(page: Page, token: string): Promise<void> {
  await page.goto("/#/data");
  await page.getByLabel(copy.data_access_token).fill(token);
  await page.getByRole("button", { name: copy.data_connect, exact: true }).click();
}

test("a wrong access token is refused", async ({ page }) => {
  await connect(page, "wrong");
  await expect(page.getByRole("alert")).toContainText(copy.data_wrong_token);
});

test("a refused change is shown, and does not hold back the next one", async ({ browser }) => {
  const device = await browser.newContext({ serviceWorkers: "block" });
  const page = await device.newPage();
  await connect(page, ACCESS_TOKEN);
  await expect(page.getByText(copy.data_synced, { exact: true })).toBeVisible();
  await page.route("**/api/data", async (route) => {
    const body = route.request().postData() ?? "";
    await route.continue({ postData: body.replace('"name":"Broken"', '"name":""') });
  });

  await page.goto("/#/library");
  for (const name of ["Broken", "Good Morning"]) {
    await page.getByRole("textbox", { name: copy.library_new_exercise }).fill(name);
    await page.getByRole("button", { name: copy.shared_add_exercise }).click();
  }
  await page.goto("/#/data");
  const refused = page.getByRole("region", { name: copy.data_rejected_title });
  await expect(refused).toBeVisible({ timeout: 20_000 });
  await page.goto("/#/library");
  await expect(page.locator("summary", { hasText: "Broken" })).toHaveCount(0);
  await expect(page.locator("summary", { hasText: "Good Morning" })).toBeVisible();

  await page.goto("/#/data");
  await refused.getByRole("button", { name: copy.data_rejected_dismiss }).click();
  await expect(refused).toHaveCount(0);
  await device.close();
});

test("devices share what they logged alone, offline and together", async ({ page, browser }) => {
  await createPushProgram(page);
  await startPush(page);
  await doneButton(page, 1).click();
  await endSession(page);
  await expect(page.getByText(copy.history_set({ load: 60, reps: 8 }))).toBeVisible();
  await connect(page, ACCESS_TOKEN);
  await expect(page.getByText(copy.data_synced, { exact: true })).toBeVisible();

  const otherDevice = await browser.newContext();
  const other = await otherDevice.newPage();
  await connect(other, ACCESS_TOKEN);
  await other.goto("/#/");
  await other.getByRole("link", { name: new RegExp(copy.home_history_sets_one) }).click();
  await expect(other.getByText(copy.history_set({ load: 60, reps: 8 }))).toBeVisible();

  await otherDevice.setOffline(true);
  await other.goto("/#/");
  await startPush(other);
  await doneButton(other, 1).click();
  await expect(doneButton(other, 1)).toHaveAttribute("aria-pressed", "true");
  await otherDevice.setOffline(false);

  await page.goto("/#/workout");
  await expect(doneButton(page, 1)).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  await endSession(page);
  await other.goto("/#/");
  await expect(
    other.getByRole("link", { name: new RegExp(copy.home_history_sets_one) }),
  ).toHaveCount(2);
  await otherDevice.close();
});
