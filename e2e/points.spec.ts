import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

async function teamIdOf(page: Page, name: string) {
  await page.goto("/teams");
  const href = await page.getByRole("link", { name }).getAttribute("href");
  return href!.split("/").pop()!;
}

for (const username of ["demo-player", "demo-mentor"]) {
  test(`${username} sees own team points and cannot switch with ?team`, async ({ page }) => {
    await login(page, username);
    await expect(page.getByRole("heading", { name: "แต้มของทีม มกุล 0" })).toBeVisible();
    await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("200");
    await expect(page.getByLabel("แต้มสะสม")).toHaveText("260");
    await expect(page.getByRole("listitem").filter({ hasText: "ลงทะเบียนครบ" })).toContainText("60");
    const otherTeam = await teamIdOf(page, "มกุล 1");
    await page.goto(`/?team=${otherTeam}`);
    await expect(page.getByRole("heading", { name: "แต้มของทีม มกุล 0" })).toBeVisible();
    await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("200");
  });
}

test("mentor check-in raises the balance and cancel restores it", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("200");
  await page.goto("/check-in");
  const row = page
    .getByRole("region", { name: "ลงทะเบียนเข้าค่าย" })
    .getByRole("row", { name: /ผู้เล่นตัวอย่าง/ });
  await row.getByRole("button", { name: "เช็กอิน" }).click();
  await expect(row.getByRole("button", { name: "ยกเลิก" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("220");
  await page.goto("/check-in");
  await row.getByRole("button", { name: "ยกเลิก" }).click();
  await expect(row.getByRole("button", { name: "เช็กอิน" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("200");
});

test("product owner can switch teams", async ({ page }) => {
  await login(page, "demo-po");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "มกุล 1", exact: true }).click();
  await expect(page.getByRole("heading", { name: "แต้มของทีม มกุล 1" })).toBeVisible();
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("60");
});
