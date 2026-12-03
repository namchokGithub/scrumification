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
  // Other teams sit behind "ดูทีมอื่น" for team members.
  await expect(page.getByRole("link", { name: "มกุล 1" })).toBeHidden();
  await page.getByText("ดูทีมอื่น").click();
  await page.getByRole("link", { name: "มกุล 1" }).click();
  await expect(page).toHaveURL(/team=/);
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
    page.getByRole("region", { name: "กิจกรรมวันนี้" }).getByRole("listitem").filter({ hasText: "ลงทะเบียนเข้าค่าย" }),
  ).toBeVisible();
});

test("admin can cancel a deactivated player's check-in from the check-in page", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  // p2-2 (team มกุล 2) has a seeded check-in for yesterday in "ลงทะเบียนเข้าค่าย".
  await page.goto("/admin/users");
  const userRow = page.getByRole("row", { name: /p2-2/ });
  const name = (await userRow.getByRole("cell").first().textContent())!.trim();
  const openYesterday = async () => {
    await page.goto("/check-in");
    await page.getByRole("link", { name: "มกุล 2", exact: true }).click();
    const today = await page.getByLabel("วันที่").inputValue();
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    await page.getByLabel("วันที่").fill(d.toISOString().slice(0, 10));
    await page.getByRole("button", { name: "ดู" }).click();
    return page.getByRole("region", { name: "ลงทะเบียนเข้าค่าย" }).getByRole("row", { name: new RegExp(name) });
  };
  await userRow.getByRole("button", { name: "จัดการ p2-2" }).click();
  await page.getByRole("menuitem", { name: "ปิดใช้งาน" }).click();
  await expect(userRow).toContainText("ปิดใช้งาน");
  try {
    const row = await openYesterday();
    await expect(row).toContainText("ปิดใช้งาน");
    await row.getByRole("button", { name: "ยกเลิก" }).click();
    await expect(row).toHaveCount(0); // a deactivated player without a check-in is not listed
  } finally {
    // Restore seeded state for later specs: reactivate, then check in again for yesterday.
    await page.goto("/admin/users");
    const restore = page.getByRole("row", { name: /p2-2/ });
    if ((await restore.textContent())!.includes("ปิดใช้งาน")) {
      await restore.getByRole("button", { name: "จัดการ p2-2" }).click();
      await page.getByRole("menuitem", { name: "เปิดใช้งาน" }).click();
      await expect(restore).not.toContainText("ปิดใช้งาน");
    }
    const row = await openYesterday();
    if (await row.getByRole("button", { name: "เช็กอิน" }).count()) {
      await row.getByRole("button", { name: "เช็กอิน" }).click();
      await expect(row.getByRole("button", { name: "ยกเลิก" })).toBeVisible();
    }
  }
});

test("each activity shows how many players are checked in and whether it is open", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  const section = page.getByRole("region", { name: "ลงทะเบียนเข้าค่าย" });
  await expect(section.getByText("เปิดอยู่")).toBeVisible();
  const progress = section.getByText(/^เช็กอินแล้ว \d+\/\d+$/);
  const [done, total] = (await progress.textContent())!.match(/(\d+)\/(\d+)/)!.slice(1).map(Number);
  const row = section.getByRole("row", { name: /ผู้เล่นตัวอย่าง/ });
  await row.getByRole("button", { name: "เช็กอิน" }).click();
  await expect(progress).toHaveText(`เช็กอินแล้ว ${done + 1}/${total}`);
  await row.getByRole("button", { name: "ยกเลิก" }).click();
  await expect(progress).toHaveText(`เช็กอินแล้ว ${done}/${total}`);
});

test("mentor checks in the whole team after confirming, then cancels one by one", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  const section = page.getByRole("region", { name: "กิจกรรมกลุ่มสัมพันธ์" });
  const all = section.getByRole("button", { name: /^เช็กอินทั้งทีม \(\d+\)$/ });
  const count = Number((await all.textContent())!.match(/\d+/)![0]);
  await all.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(`เช็กอิน ${count} คนที่ยังไม่ได้เช็กอินใน กิจกรรมกลุ่มสัมพันธ์`);
  await expect(dialog).toContainText("ผู้เล่นตัวอย่าง");
  try {
    await dialog.getByRole("button", { name: "ยืนยันเช็กอิน" }).click();
    await expect(page.getByText(`เช็กอินแล้ว ${count} คน`)).toBeVisible();
    await expect(section).toContainText(`เช็กอินแล้ว ${count}/${count}`);
    await expect(all).toBeHidden();
  } finally {
    // Undo, so later specs see the seeded balance.
    const cancel = section.getByRole("button", { name: "ยกเลิก" });
    while ((await cancel.count()) > 0) {
      const before = await cancel.count();
      await cancel.first().click();
      await expect(cancel).toHaveCount(before - 1);
    }
  }
});
