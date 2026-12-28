import { expect, test } from "@playwright/test";

import * as copy from "../src/copy.generated.ts";
import { createPushProgram, doneButton, endSession, startPush } from "./gym.ts";

const BENCH = copy.shared_exercise_with_variant({ exercise: "Bench Press", variant: "Barbell" });

function benchLoad(number: number): string {
  return copy.workout_load_label({ name: BENCH, number });
}

test.beforeEach(async ({ page }) => {
  await createPushProgram(page);
});

test("logs a session, and advances the load the next time", async ({ page }) => {
  await startPush(page);
  await expect(page.getByLabel(benchLoad(1))).toHaveValue("60");
  await doneButton(page, 1).click();
  await expect(page.getByLabel(copy.workout_rest_label)).toContainText("1:");
  await page.getByLabel(copy.workout_reps_label({ name: BENCH, number: 2 })).fill("8");
  await doneButton(page, 2).click();

  await expect(page.getByText(copy.shared_superset)).toBeVisible();
  await doneButton(page, 1).click();
  await endSession(page);

  await expect(page.getByText(copy.history_set({ load: 60, reps: 8 }))).toHaveCount(2);
  await expect(page.getByText(copy.history_set_without_load({ reps: 10 }))).toBeVisible();
  await expect(page.getByText(copy.history_set({ load: 8, reps: 15 }))).toBeVisible();

  await page.goto("/#/");
  await expect(page.getByText(copy.home_history_sets_other({ count: 3 }))).toBeVisible();
  await startPush(page);
  await expect(page.getByLabel(benchLoad(1))).toHaveValue("62.5");
});

test("keeps only the sets that were done", async ({ page }) => {
  await startPush(page);
  await doneButton(page, 1).click();
  await endSession(page);
  await expect(page.getByText(copy.history_set({ load: 60, reps: 8 }))).toHaveCount(1);
  await expect(page.getByText("Dip")).toHaveCount(0);
});

test("a discarded session leaves no history", async ({ page }) => {
  await startPush(page);
  await doneButton(page, 1).click();
  await page.getByRole("button", { name: copy.workout_discard }).click();
  await page.getByRole("dialog").getByRole("button", { name: copy.workout_discard }).click();
  await expect(page.getByText(copy.home_history_empty)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.home_start_label({ name: "Push" }) }),
  ).toBeEnabled();
});

test("adds, reorders, substitutes and removes exercises", async ({ page }) => {
  await startPush(page);
  await page.getByRole("button", { name: copy.workout_substitute_label({ name: BENCH }) }).click();
  await page.getByRole("searchbox").fill("Machine Press");
  await page.getByRole("button", { name: copy.picker_create({ name: "Machine Press" }) }).click();
  await expect(
    page.getByLabel(copy.workout_reps_label({ name: "Machine Press", number: 1 })),
  ).toBeVisible();

  await page.getByRole("button", { name: copy.shared_add_exercise }).click();
  await page.getByRole("searchbox").fill("Dip");
  await page.getByRole("dialog").getByRole("button", { name: "Dip", exact: true }).click();
  await page.getByRole("button", { name: copy.picker_add, exact: true }).click();
  await expect(page.getByRole("heading", { name: "Dip" })).toBeVisible();

  const schedule = page.getByRole("listitem").filter({ has: page.getByText(/^\d\/\d$/) });
  await page
    .getByRole("button", { name: copy.shared_move_up_label({ name: "Dip" }), exact: true })
    .click();
  await expect(schedule.nth(1)).toContainText(/^Dip\s*0\/3/);

  await page
    .getByRole("button", { name: copy.shared_remove_label({ name: "Machine Press" }) })
    .click();
  await page.getByRole("button", { name: copy.shared_remove, exact: true }).click();
  await expect(schedule).toHaveCount(2);
});

test("a session in progress survives a reload", async ({ page }) => {
  await startPush(page);
  await page.getByLabel(benchLoad(1)).fill("61,5");
  await doneButton(page, 1).click();
  await expect(doneButton(page, 1)).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(doneButton(page, 1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel(benchLoad(2))).toHaveValue("61.5");
  await expect(page.getByRole("button", { name: copy.workout_rest_skip })).toBeVisible();
});

test("works offline after the first visit", async ({ page, context }) => {
  await page.evaluate("navigator.serviceWorker.ready.then(() => null)");
  await context.setOffline(true);
  await page.reload();
  await startPush(page);
  await doneButton(page, 1).click();
  await endSession(page);
  await expect(page.getByText(copy.history_set({ load: 60, reps: 8 }))).toBeVisible();
  await page.goto("/#/");
  await page
    .getByRole("link", { name: copy.home_edit_program_label({ name: "Push Pull" }) })
    .click();
  await page.getByRole("button", { name: copy.program_yaml }).click();
  await expect(page.getByRole("textbox", { name: copy.program_yaml_label })).toHaveValue(
    /Bench Press/,
  );
});
