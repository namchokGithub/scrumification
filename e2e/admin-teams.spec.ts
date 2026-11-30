import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("admin renames a team, duplicate names are refused, and the name is restored", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "จัดการทีม" }).click();
  const rename = async (from: RegExp, to: string) => {
    await page.getByRole("row", { name: from }).getByRole("button", { name: "แก้ไข" }).click();
    await page.getByLabel("ชื่อทีม").fill(to);
    await page.getByRole("button", { name: "บันทึก" }).click();
  };
  try {
    await rename(/^.*มกุล 9.*$/, "มกุล 9 E2E");
    await expect(page.getByRole("cell", { name: "มกุล 9 E2E", exact: true })).toBeVisible();
    await page.goto("/teams");
    await expect(page.getByRole("link", { name: /มกุล 9 E2E/ })).toBeVisible();
    await page.goto("/admin/teams");
    await rename(/มกุล 9 E2E/, "มกุล 1");
    await expect(page.getByText("มีทีมชื่อนี้แล้ว")).toBeVisible();
    await page.keyboard.press("Escape");
  } finally {
    await page.goto("/admin/teams");
    if (await page.getByRole("cell", { name: "มกุล 9 E2E", exact: true }).count()) {
      await rename(/มกุล 9 E2E/, "มกุล 9");
      await expect(page.getByRole("cell", { name: "มกุล 9", exact: true })).toBeVisible();
    }
  }
});
