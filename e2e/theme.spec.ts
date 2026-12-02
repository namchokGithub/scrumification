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
