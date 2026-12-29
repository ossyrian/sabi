import { expect, type Locator, type Page } from "@playwright/test";

import * as copy from "../src/copy.generated.ts";

const PUSH_DAY = `name: Push Pull
sessions:
  - name: Push
    blocks:
      - exercise: Bench Press
        variant: Barbell
        reps: 5-8
        load: 60
        progression: Double progression
        sets: 2
        rest: 90
      - sets: 1
        rest: 0
        exercises:
          - exercise: Dip
            reps: 10
          - exercise: Lateral Raise
            reps: 12-15
            load: 8
`;

export async function addProgression(page: Page): Promise<void> {
  await page.goto("/#/library");
  await page.getByRole("button", { name: copy.library_add_progression }).click();
  await page.getByRole("button", { name: copy.shared_save }).click();
  await expect(page.getByRole("button", { name: copy.library_add_progression })).toBeVisible();
}

export async function createPushProgram(page: Page): Promise<void> {
  await addProgression(page);
  await page.goto("/#/");
  await page.getByRole("button", { name: copy.home_new_program }).click();
  await page.getByRole("button", { name: copy.program_yaml }).click();
  await page.getByRole("textbox", { name: copy.program_yaml_label }).fill(PUSH_DAY);
  await expect(page.getByText(copy.program_yaml_adds({ names: "Bench Press" }))).toBeVisible();
  await page.getByRole("button", { name: copy.shared_save }).click();
  await expect(page.getByRole("heading", { name: "Push Pull" })).toBeVisible();
  await page.goto("/#/");
}

export async function startPush(page: Page): Promise<void> {
  await page.getByRole("button", { name: copy.home_start_label({ name: "Push" }) }).click();
  await expect(page.getByRole("heading", { name: "Push", exact: true })).toBeVisible();
}

export function doneButton(page: Page, set: number): Locator {
  return page.getByRole("button", { name: copy.workout_done_label({ number: set }) });
}

export async function endSession(page: Page): Promise<void> {
  await page.getByRole("button", { name: copy.workout_end, exact: true }).click();
  await page.getByRole("button", { name: copy.workout_end_confirm }).click();
}
