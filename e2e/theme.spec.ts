import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("theme", () => {
  test.use({ colorScheme: "dark" });

  test("follows the system by default, and a chosen theme survives a reload", async ({ page }) => {
    await login(page, "demo-player");
    await expect(page).toHaveURL("/");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/); // system = dark here
    await page.getByRole("button", { name: /^ธีม/ }).click();
    await page.getByRole("menuitemradio", { name: "สว่าง" }).click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await expect(page.getByRole("button", { name: "ธีม: สว่าง" })).toBeVisible();
  });
});

test("team badges and colors identify teams on the leaderboard", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.goto("/leaderboard");
  const row = page.getByRole("region", { name: "อันดับทีม" }).getByRole("row", { name: /มกุล 0/ });
  await expect(row.locator('img[src*="makul-0"]')).toBeVisible();
});

test("admins get the blue-red staff theme and a staff badge; players keep indigo", async ({ page, browser }) => {
  const primary = (p: import("@playwright/test").Page) =>
    p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--primary").trim());
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("banner").getByText("ทีมงาน", { exact: true })).toBeVisible();
  const staff = await primary(page);

  const player = await browser.newPage();
  await login(player, "demo-player");
  await expect(player).toHaveURL("/");
  await expect(player.getByRole("banner").getByText("ทีมงาน", { exact: true })).toHaveCount(0);
  expect(await primary(player)).not.toBe(staff);
  await player.close();
});
