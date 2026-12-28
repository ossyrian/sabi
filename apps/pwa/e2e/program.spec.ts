import { expect, test } from "@playwright/test";

import * as copy from "../src/copy.generated.ts";
import { createPushProgram } from "./gym.ts";

test("builds a program in the visual editor", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: copy.home_new_program }).click();
  await page.getByLabel(copy.program_name).fill("Legs");
  await page.getByRole("button", { name: copy.program_add_session }).click();
  await page.getByRole("button", { name: copy.shared_add_exercise }).click();
  for (const name of ["Squat", "Leg Curl"]) {
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("button", { name: copy.picker_create({ name }) }).click();
  }
  await page.getByRole("button", { name: copy.picker_add_superset }).click();
  await page.getByLabel(copy.program_sets_label({ name: "Squat + Leg Curl" })).fill("5");
  await page.getByLabel(copy.program_reps_from_label({ name: "Squat" })).fill("20");
  await page.getByLabel(copy.program_reps_from_label({ name: "Squat" })).blur();
  await expect(page.getByLabel(copy.program_reps_to_label({ name: "Squat" }))).toHaveValue("20");

  await page.getByRole("button", { name: copy.program_yaml }).click();
  const yaml = page.getByRole("textbox", { name: copy.program_yaml_label });
  await expect(yaml).toHaveValue(/name: Legs/);
  await expect(yaml).toHaveValue(/sets: 5/);
  await expect(yaml).toHaveValue(/exercise: Leg Curl/);
});

test("the YAML editor points at a mistake and does not save it", async ({ page }) => {
  await createPushProgram(page);
  await page
    .getByRole("link", { name: copy.home_edit_program_label({ name: "Push Pull" }) })
    .click();
  await page.getByRole("button", { name: copy.program_yaml }).click();
  const yaml = page.getByRole("textbox", { name: copy.program_yaml_label });
  await yaml.fill("name: Push Pull\nsessions:\n  - nam: Push");
  await expect(
    page.getByText(
      copy.program_yaml_problem({
        line: 3,
        problem: copy.program_yaml_missing({ field: "name" }),
      }),
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: copy.shared_save })).toBeDisabled();
});

test("edits to an exercise do not undo each other", async ({ page }) => {
  await createPushProgram(page);
  await page.goto("/#/library");
  await page.locator("summary", { hasText: "Dip" }).click();
  const dip = page.locator("details[open]");
  await dip.evaluate(
    (editor, names) => {
      const choose = (name: string, value: string): void => {
        const label = [...editor.querySelectorAll("label")].find((item) =>
          item.textContent.includes(name),
        );
        const select = label?.querySelector("select");
        if (!select) throw new Error(`no choice for ${name}`);
        select.value = value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      };
      choose(names.first, "primary");
      choose(names.second, "secondary");
    },
    { first: copy.muscle_group_chest, second: copy.muscle_group_triceps },
  );
  await expect(dip.locator("summary")).toContainText(copy.muscle_group_chest);
  await page.reload();
  await page.locator("summary", { hasText: "Dip" }).click();
  await expect(dip.getByLabel(copy.muscle_group_triceps)).toHaveValue("secondary");
  await expect(dip.getByLabel(copy.muscle_group_chest)).toHaveValue("primary");
});
