import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("home shows earned achievements as badges and folds away the rest", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  const achievements = page.getByRole("region", { name: "Achievement ของทีม" });
  const registered = achievements.getByRole("listitem").filter({ hasText: "ลงทะเบียนครบ" });
  await expect(registered).toContainText("×3");
  await expect(registered).toContainText("60");
  await expect(achievements.getByRole("listitem").filter({ hasText: "ทีมนำเสนอยอดเยี่ยม" })).toContainText("×1");
  // Not yet earned: folded away until opened.
  const locked = achievements.getByText("สามัคคีกลุ่ม");
  await expect(locked).toBeHidden();
  await // Other specs may add achievements, so the locked count varies.
  await achievements.getByText(/^ยังไม่ได้ \(\d+\)$/).click();
  await expect(locked).toBeVisible();
});

test("today's activities show the team's and the player's own check-in status", async ({ page, browser }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  const today = page.getByRole("region", { name: "กิจกรรมวันนี้" });
  const registration = today.getByRole("listitem").filter({ hasText: "ลงทะเบียนเข้าค่าย" });
  await expect(registration).toContainText("เปิดอยู่");
  await expect(registration).toContainText(/เช็กอินแล้ว 0\/\d+/);

  await page.goto("/check-in");
  const row = page
    .getByRole("region", { name: "ลงทะเบียนเข้าค่าย" })
    .getByRole("row", { name: /ผู้เล่นตัวอย่าง/ });
  await row.getByRole("button", { name: "เช็กอิน" }).click();
  await expect(row.getByRole("button", { name: "ยกเลิก" })).toBeVisible();
  try {
    await page.goto("/");
    await expect(registration).toContainText(/เช็กอินแล้ว 1\/\d+/);

    const player = await browser.newPage();
    await login(player, "demo-player");
    await expect(player).toHaveURL("/");
    const own = player
      .getByRole("region", { name: "กิจกรรมวันนี้" })
      .getByRole("listitem")
      .filter({ hasText: "ลงทะเบียนเข้าค่าย" });
    await expect(own).toContainText("คุณเช็กอินแล้ว");
    await expect(
      player.getByRole("region", { name: "กิจกรรมวันนี้" }).getByRole("listitem").filter({ hasText: "กิจกรรมกลุ่มสัมพันธ์" }),
    ).not.toContainText("คุณเช็กอินแล้ว");
    await player.close();
  } finally {
    await page.goto("/check-in");
    await row.getByRole("button", { name: "ยกเลิก" }).click();
    await expect(row.getByRole("button", { name: "เช็กอิน" })).toBeVisible();
  }
});
