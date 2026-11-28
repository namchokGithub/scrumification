import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("admin creates an activity achievement", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "จัดการ achievement" }).click();
  await page.getByRole("button", { name: "เพิ่ม achievement" }).click();
  await page.getByLabel("ชื่อ achievement").fill("ตรงเวลา E2E");
  await page.getByLabel("แต้ม").fill("40");
  await page.getByLabel("กิจกรรม", { exact: true }).selectOption({ label: "Daily Scrum" });
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByRole("row", { name: /ตรงเวลา E2E/ })).toContainText("Daily Scrum");
});

test("used achievement cannot be deleted", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/achievements");
  await page.getByRole("row", { name: /ลงทะเบียนครบ/ }).getByRole("button", { name: "ลบ" }).click();
  await page.getByRole("button", { name: "ยืนยันการลบ" }).click();
  await expect(page.getByText("achievement นี้มีประวัติแต้มแล้ว ลบไม่ได้")).toBeVisible();
});

test("admin awards and revokes a special award", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "รางวัลพิเศษ" }).click();
  await expect(page.getByRole("heading", { name: "รางวัลพิเศษ" })).toBeVisible();
  await page.getByLabel("ทีม", { exact: true }).selectOption({ label: "มกุล 9" });
  await page.getByLabel("รางวัล").selectOption({ label: "ช่วยเหลือทีมอื่น (100 แต้ม)" });
  await page.getByRole("button", { name: "มอบรางวัล" }).click();
  const row = page.getByRole("row", { name: /มกุล 9.*ช่วยเหลือทีมอื่น/ });
  await row.getByRole("button", { name: "เพิกถอน" }).click();
  await page.getByRole("button", { name: "ยืนยันการเพิกถอน" }).click();
  await expect(row.getByText("เพิกถอนแล้ว")).toBeVisible();
});

test("mentor cannot open achievement or award admin", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/admin/achievements"))?.status()).toBe(404);
  expect((await page.goto("/admin/special-awards"))?.status()).toBe(404);
});
