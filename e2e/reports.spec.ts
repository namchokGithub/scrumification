import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("product owner reads yesterday's check-ins and team achievements", async ({ page }) => {
  await login(page, "demo-po");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "รายงาน" }).click();
  await expect(page.getByRole("heading", { name: "รายงานการเช็กอิน" })).toBeVisible();
  const today = await page.getByLabel("ถึง").inputValue();
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  // Yesterday only: earlier specs add (cancelled) check-ins for today.
  await page.getByLabel("ตั้งแต่").fill(d.toISOString().slice(0, 10));
  await page.getByLabel("ถึง").fill(d.toISOString().slice(0, 10));
  await page.getByRole("button", { name: "ดูรายงาน" }).click();
  // Count active rows only: the check-in spec cancels and redoes one of yesterday's seeded check-ins.
  await expect(page.getByRole("table").getByRole("row").filter({ hasText: "ปกติ" })).toHaveCount(15);
  await page.getByRole("link", { name: "Achievement" }).click();
  await expect(page.getByRole("heading", { name: "รายงาน Achievement" })).toBeVisible();
  await page.getByLabel("ทีม").selectOption({ label: "มกุล 0" });
  await page.getByRole("button", { name: "ดูรายงาน" }).click();
  await expect(page).toHaveURL(/team=/);
  await expect(page.getByRole("row", { name: /ลงทะเบียนครบ/ })).toContainText("60");
});

test("players cannot open reports", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/reports/activities"))?.status()).toBe(404);
  expect((await page.goto("/reports/achievements"))?.status()).toBe(404);
});
