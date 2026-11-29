import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("everyone sees team ranking with ties and individual awards", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await expect(page.getByLabel("อันดับ")).toHaveText("1/10");
  await page.getByRole("link", { name: "Leaderboard" }).click();
  const ranking = page.getByRole("region", { name: "อันดับทีม" });
  await expect(ranking.getByRole("row", { name: /มกุล 0/ }).getByRole("cell").first()).toHaveText("1");
  await expect(ranking.getByRole("row", { name: /มกุล 1/ }).getByRole("cell").first()).toHaveText("4");
  await expect(ranking.getByRole("row", { name: /มกุล 4/ }).getByRole("cell").first()).toHaveText("4");
  await expect(page.getByRole("region", { name: "รางวัลรายบุคคล" })).toContainText("ขวัญใจเพื่อน");
});

test("admin hides the leaderboard; players then see it closed and no rank on Home", async ({ page, browser }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/leaderboard");
  await page.getByRole("button", { name: "ซ่อน Leaderboard" }).click();
  await expect(page.getByText("ซ่อนอยู่ เห็นเฉพาะ admin")).toBeVisible();
  await expect(page.getByRole("region", { name: "อันดับทีม" })).toBeVisible();
  const player = await browser.newPage();
  await login(player, "demo-player");
  await expect(player.getByLabel("ยอดคงเหลือ")).toBeVisible();
  await expect(player.getByLabel("อันดับ")).toHaveCount(0);
  await player.goto("/leaderboard");
  await expect(player.getByText("Leaderboard ยังไม่เปิดให้ดู")).toBeVisible();
  await expect(player.getByRole("region", { name: "อันดับทีม" })).toHaveCount(0);
  await player.close();
  await page.getByRole("button", { name: "แสดง Leaderboard" }).click(); // restore for later specs
  await expect(page.getByText("แสดงให้ทุกคนเห็นอยู่")).toBeVisible();
});

test("admin grants an individual award; duplicate grant is refused", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "รางวัลรายบุคคล" }).click();
  const grant = page.getByRole("region", { name: "มอบรางวัล" });
  await grant.getByLabel("รางวัล").selectOption({ label: "ขวัญใจเพื่อน" });
  await grant.getByLabel("ผู้เล่น").selectOption({ label: "ผู้เล่นตัวอย่าง (มกุล 0)" });
  await grant.getByRole("button", { name: "มอบรางวัล" }).click();
  await expect(page.getByText("ผู้เล่นคนนี้ได้รับรางวัลนี้แล้ว")).toBeVisible();
});

test("mentor cannot open individual award admin", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/admin/individual-awards"))?.status()).toBe(404);
});
