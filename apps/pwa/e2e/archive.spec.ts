import { expect, test } from "@playwright/test";

import * as copy from "../src/copy.generated.ts";
import { createPushProgram, doneButton, endSession, startPush } from "./gym.ts";

test("moves everything to another device through a file", async ({ page, browser }) => {
  await createPushProgram(page);
  await startPush(page);
  await doneButton(page, 1).click();
  await endSession(page);
  await expect(page.getByText(copy.history_set({ load: 60, reps: 8 }))).toBeVisible();
  await page.goto("/#/data");
  const exporting = page.waitForEvent("download");
  await page.getByRole("button", { name: copy.data_export_csv }).click();
  const download = await exporting;
  const path = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(path);

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto("/#/data");
  await otherPage.getByLabel(copy.data_import).setInputFiles(path);
  await expect(
    otherPage.getByText(copy.data_imported({ count: 7, file: download.suggestedFilename() })),
  ).toBeVisible();
  await otherPage.goto("/#/");
  await expect(
    otherPage.getByRole("button", { name: copy.home_start_label({ name: "Push" }) }),
  ).toBeVisible();
  await otherPage.getByRole("link", { name: new RegExp(copy.home_history_sets_one) }).click();
  await expect(otherPage.getByText(copy.history_set({ load: 60, reps: 8 }))).toBeVisible();
  await other.close();
});
