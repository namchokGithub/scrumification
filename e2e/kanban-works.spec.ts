import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("everyone sees the sample Kanban board with no fake controls", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Kanban" }).click();
  for (const column of ["Todo", "Doing", "Done"]) {
    await expect(page.getByRole("region", { name: column })).toBeVisible();
  }
  await expect(page.getByRole("region", { name: "Done" }).getByRole("article")).toHaveCount(2);
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
});

test("admin adds, renames and deletes a work; blank names are refused", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "จัดการงาน" }).click();
  await page.getByRole("button", { name: "เพิ่มงาน" }).click();
  await page.getByLabel("ชื่องาน").fill("   ");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("กรุณากรอกชื่องาน").first()).toBeVisible();
  await page.getByLabel("ชื่องาน").fill("งาน E2E");
  await page.getByRole("button", { name: "บันทึก" }).click();
  const row = page.getByRole("row", { name: /งาน E2E/ });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "แก้ไข" }).click();
  await page.getByLabel("ชื่องาน").fill("งาน E2E แก้แล้ว");
  await page.getByRole("button", { name: "บันทึก" }).click();
  const renamed = page.getByRole("row", { name: /งาน E2E แก้แล้ว/ });
  await expect(renamed).toBeVisible();
  await renamed.getByRole("button", { name: "ลบ" }).click();
  await page.getByRole("button", { name: "ยืนยันการลบ" }).click();
  await expect(page.getByRole("row", { name: /งาน E2E/ })).toHaveCount(0);
});

test("mentor cannot open work admin", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/admin/works"))?.status()).toBe(404);
});
