import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("mentor checks in and cancels own player", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "เช็กอิน", exact: true }).click();
  const section = page.getByRole("region", { name: "ลงทะเบียนเข้าค่าย" });
  const row = section.getByRole("row", { name: /ผู้เล่นตัวอย่าง/ });
  await row.getByRole("button", { name: "เช็กอิน" }).click();
  await expect(row.getByRole("button", { name: "ยกเลิก" })).toBeVisible();
  await row.getByRole("button", { name: "ยกเลิก" }).click();
  await expect(row.getByRole("button", { name: "เช็กอิน" })).toBeVisible();
});

test("player sees status read-only", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  await expect(page.getByRole("heading", { name: "เช็กอินกิจกรรม" })).toBeVisible();
  await expect(page.getByRole("button", { name: "เช็กอิน" })).toHaveCount(0);
});

test("mentor viewing another team has no buttons", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  await page.getByRole("link", { name: "มกุล 1" }).click();
  await expect(page.getByRole("button", { name: "เช็กอิน" })).toHaveCount(0);
});

test("admin can pick a date", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  await expect(page.getByLabel("วันที่")).toBeVisible();
});

test("everyone can list all teams", async ({ page }) => {
  await login(page, "demo-po");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "ทีมทั้งหมด" }).click();
  await expect(page.getByRole("link", { name: /มกุล \d/ })).toHaveCount(10);
});

test("home lists today's activities", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page.getByRole("heading", { name: "กิจกรรมวันนี้" })).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: "ลงทะเบียนเข้าค่าย" }),
  ).toBeVisible();
});
