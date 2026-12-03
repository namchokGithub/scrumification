import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("scrummaster creates a player who can then log in", async ({ page, browser }) => {
  await login(page, "demo-scrummaster");
  // Wait for the sign-in redirect, otherwise goto() races the login request.
  await expect(page).toHaveURL("/");
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "เพิ่มผู้ใช้" }).click();
  await page.getByLabel("ชื่อ", { exact: true }).fill("ผู้เล่นใหม่");
  await page.getByLabel("ชื่อผู้ใช้").fill("e2e-new");
  await page.getByLabel("รหัสผ่าน").fill("password1");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByRole("cell", { name: "e2e-new", exact: true })).toBeVisible();
  const other = await browser.newPage();
  await login(other, "e2e-new", "password1");
  await expect(other.getByRole("heading", { name: "สวัสดี ผู้เล่นใหม่" })).toBeVisible();
  await other.close();
});

test("protected demo row has no edit actions", async ({ page }) => {
  await login(page, "demo-scrummaster");
  // Wait for the sign-in redirect, otherwise goto() races the login request.
  await expect(page).toHaveURL("/");
  await page.goto("/admin/users");
  const row = page.getByRole("row", { name: /demo-player/ });
  await expect(row.getByText("บัญชีตัวอย่าง")).toBeVisible();
  await expect(row.getByRole("button")).toHaveCount(0);
});

test("player sees own team members", async ({ page }) => {
  await login(page, "demo-player");
  await page.getByRole("link", { name: "ทีมของฉัน" }).click();
  await expect(page.getByRole("heading", { name: "มกุล 0" })).toBeVisible();
  await expect(page.getByText("พี่เลี้ยงตัวอย่าง")).toBeVisible();
});
