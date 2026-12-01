import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("unauthenticated visit redirects to login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});

for (const [username, roleLabel] of [
  ["demo-player", "ผู้เล่น"],
  ["demo-mentor", "พี่เลี้ยง"],
  ["demo-po", "Product Owner"],
  ["demo-scrummaster", "ScrumMaster"],
]) {
  test(`${username} logs in and sees role`, async ({ page }) => {
    await login(page, username);
    await expect(page.getByText(`บทบาท: ${roleLabel}`)).toBeVisible();
  });
}

test("wrong password shows thai error", async ({ page }) => {
  await login(page, "demo-player", "wrong");
  await expect(page.getByText("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง")).toBeVisible();
});

test("player cannot open admin", async ({ page }) => {
  await login(page, "demo-player");
  // Wait for the sign-in redirect, otherwise goto() races the login request.
  await expect(page).toHaveURL("/");
  const res = await page.goto("/admin/users");
  expect(res?.status()).toBe(404);
});

test("logout returns to login", async ({ page }) => {
  await login(page, "demo-player");
  await page.getByRole("button", { name: "ออกจากระบบ" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("after login the user lands on the page they first asked for", async ({ page }) => {
  await page.goto("/shop");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("ชื่อผู้ใช้").fill("demo-player");
  await page.getByLabel("รหัสผ่าน").fill("demo1234");
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/shop$/);
});
