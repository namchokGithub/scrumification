import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("admin narrows the user list by search, team and role, then clears it", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/users");
  const rows = page.getByRole("table").getByRole("row");
  const all = await rows.count();
  await page.getByRole("searchbox", { name: "ค้นหาผู้ใช้" }).fill("p0-");
  await page.getByRole("button", { name: "ค้นหา" }).click();
  await expect(page).toHaveURL(/q=p0-/);
  await expect(rows).toHaveCount(1 + 4);
  await expect(page.getByText(/แสดง 4 จาก \d+ คน/)).toBeVisible();

  await page.getByRole("searchbox", { name: "ค้นหาผู้ใช้" }).fill("");
  await page.getByLabel("ทีม").selectOption({ label: "มกุล 1" });
  await page.getByLabel("บทบาท").selectOption({ label: "พี่เลี้ยง" });
  await page.getByRole("button", { name: "ค้นหา" }).click();
  await expect(rows).toHaveCount(1 + 1);
  await expect(page.getByRole("cell", { name: "mentor1", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "ล้างตัวกรอง" }).click();
  await expect(page).toHaveURL("/admin/users");
  await expect(rows).toHaveCount(all);
});

test("row actions live in a menu; demo accounts have none", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/users?q=p0-1");
  const row = page.getByRole("row", { name: /p0-1/ });
  await expect(row.getByRole("button", { name: "ลบ" })).toHaveCount(0);
  await row.getByRole("button", { name: "จัดการ p0-1" }).click();
  await expect(page.getByRole("menuitem", { name: "แก้ไข" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "ปิดใช้งาน" })).toBeVisible();
  await page.getByRole("menuitem", { name: "ลบ" }).click();
  await expect(page.getByRole("dialog")).toContainText("ต้องการลบ");
  await page.keyboard.press("Escape");

  await page.goto("/admin/users?q=demo-player");
  await expect(page.getByRole("row", { name: /demo-player/ }).getByRole("button")).toHaveCount(0);
});
