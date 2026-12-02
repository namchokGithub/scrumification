import { expect, test } from "@playwright/test";
import { login } from "./helpers";

// Runs after points.spec (alphabetical, 1 worker) which leaves team 0 at 200 points.
test("player buys a common item and requests to use it", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "ร้านค้า", exact: true }).click();
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("200");
  await page.getByRole("article", { name: "ขนมว่างประจำทีม" }).getByRole("button", { name: "ซื้อ" }).click();
  await expect(page.getByRole("dialog")).toContainText("ซื้อ ขนมว่างประจำทีม 1 ชิ้น รวม 50 แต้ม?");
  await page.getByRole("button", { name: "ยืนยันการซื้อ" }).click();
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("150");
  // The card and the summary at the top show what the team owns, without scrolling to the inventory.
  await expect(page.getByRole("article", { name: "ขนมว่างประจำทีม" })).toContainText("มีในคลัง 1");
  const summary = page.getByRole("link", { name: /^คลังของทีม/ });
  await expect(summary).toContainText(/มี \d+ ชิ้น/);
  await summary.click();
  await expect(page).toHaveURL(/#inventory$/);
  await expect(page.getByRole("region", { name: "คลังของทีม" })).toBeInViewport();
  const row = page.getByRole("region", { name: "คลังของทีม" }).getByRole("row", { name: /ขนมว่างประจำทีม/ });
  await row.getByRole("button", { name: "ขอใช้" }).click();
  await expect(row.getByRole("cell").nth(2)).toHaveText("1");
});

test("daily item shows today's remaining quantity", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.goto("/shop");
  const card = page.getByRole("article", { name: "สิทธิ์เลือกงานก่อน" });
  await expect(card).toContainText("วันนี้เหลือ 3/3");
  await expect(card.getByRole("button", { name: "ซื้อ" })).toBeEnabled();
});

test("product owner sees the shop read-only", async ({ page }) => {
  await login(page, "demo-po");
  await expect(page).toHaveURL("/");
  await page.goto("/shop");
  await expect(page.getByRole("heading", { name: "ร้านค้า" })).toBeVisible();
  await expect(page.getByRole("button", { name: "ซื้อ" })).toHaveCount(0);
});

test("approval shows once on the team's Home", async ({ page, browser }) => {
  // Create a fresh request so earlier specs that opened team 0's Home can't have consumed it.
  const player = await browser.newPage();
  await login(player, "demo-player");
  await expect(player).toHaveURL("/");
  await player.goto("/shop");
  await player.getByRole("article", { name: "บัตรผ่านด่วน" }).getByRole("button", { name: "ซื้อ" }).click();
  await player.getByRole("button", { name: "ยืนยันการซื้อ" }).click();
  // Wait for the purchase: admin-shop.spec leaves one ticket in stock, so "ขอใช้" is already there
  // and clicking it while the buy is in flight was lost on CI.
  await expect(player.getByText("ซื้อ บัตรผ่านด่วน แล้ว")).toBeVisible();
  const row = player.getByRole("region", { name: "คลังของทีม" }).getByRole("row", { name: /บัตรผ่านด่วน/ });
  await row.getByRole("button", { name: "ขอใช้" }).click();
  await expect(player.getByText("ส่งคำขอใช้แล้ว")).toBeVisible();
  await player.close();

  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/item-requests");
  const pending = page.getByRole("region", { name: "รออนุมัติ" });
  const before = await pending.getByRole("row", { name: /มกุล 0.*บัตรผ่านด่วน/ }).count();
  for (let i = 0; i < before; i++) {
    await pending.getByRole("row", { name: /มกุล 0.*บัตรผ่านด่วน/ }).first().getByRole("button", { name: "อนุมัติ" }).click();
    await expect(pending.getByRole("row", { name: /มกุล 0.*บัตรผ่านด่วน/ })).toHaveCount(before - i - 1);
  }

  const mentor = await browser.newPage();
  await login(mentor, "demo-mentor");
  const notice = mentor.getByRole("region", { name: "การแจ้งเตือน" });
  await expect(notice).toContainText("บัตรผ่านด่วน ได้รับการอนุมัติแล้ว");
  await expect(notice).toHaveAttribute("data-seen", "true"); // marked only after it was shown
  await mentor.reload();
  await expect(mentor.getByRole("region", { name: "การแจ้งเตือน" })).toHaveCount(0);
});

test("a failed purchase keeps the quantity, and unavailable items say why", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.goto("/shop");
  const secret = page.getByRole("article", { name: "ไอเทมลับ" });
  await secret.getByLabel("จำนวน").fill("2");
  await secret.getByRole("button", { name: "ซื้อ" }).click();
  await expect(page.getByRole("dialog")).toContainText("รวม 600 แต้ม");
  await page.getByRole("button", { name: "ยืนยันการซื้อ" }).click();
  await expect(page.getByText("แต้มไม่พอ")).toBeVisible();
  await expect(secret.getByLabel("จำนวน")).toHaveValue("2");
  const ticket = page.getByRole("article", { name: "ตั๋วเลื่อนส่งงาน" }); // sells 12:00–13:00 only
  // Bangkok HH:MM:SS; skip the check within a minute of either edge, where the page and this clock may disagree.
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", timeStyle: "medium", hourCycle: "h23" }).format(new Date());
  if (time < "11:59:00" || time > "13:01:00") {
    await expect(ticket).toContainText(/ยังไม่ถึงเวลาขาย \(เปิด 12:00\)|หมดเวลาขายวันนี้ \(เปิดอีกครั้งพรุ่งนี้ 12:00\)/);
    await expect(ticket.getByRole("button", { name: "ซื้อ" })).toBeDisabled();
  }
});

test("pressing Enter in the quantity still asks for confirmation", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.goto("/shop");
  const card = page.getByRole("article", { name: "ขนมว่างประจำทีม" });
  await card.getByLabel("จำนวน").fill("1");
  await card.getByLabel("จำนวน").press("Enter");
  await expect(page.getByRole("dialog")).toContainText("ซื้อ ขนมว่างประจำทีม 1 ชิ้น รวม 50 แต้ม?");
  await page.keyboard.press("Escape");
  await expect(page.getByText("ซื้อ ขนมว่างประจำทีม แล้ว")).toHaveCount(0);
});
