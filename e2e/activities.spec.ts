import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("scrummaster creates, deactivates and cannot delete a used activity", async ({
  page,
}) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "จัดการกิจกรรม" }).click();
  await page.getByRole("button", { name: "เพิ่มกิจกรรม" }).click();
  await page.getByLabel("ชื่อกิจกรรม").fill("กิจกรรม E2E");
  await page.getByLabel("วันที่เริ่ม").fill("2026-11-27");
  await page.getByLabel("วันที่สิ้นสุด").fill("2026-11-30");
  await page.getByLabel("เวลาเริ่ม").fill("09:00");
  await page.getByLabel("เวลาสิ้นสุด").fill("11:00");
  await page.getByRole("button", { name: "บันทึก" }).click();
  const row = page.getByRole("row", { name: /กิจกรรม E2E/ });
  await expect(row).toContainText("09:00–11:00");
  await row.getByRole("button", { name: "ปิดใช้งาน" }).click();
  await expect(row.getByText("ปิด", { exact: true })).toBeVisible();
  const used = page.getByRole("row", { name: /ลงทะเบียนเข้าค่าย/ });
  await used.getByRole("button", { name: "ลบ" }).click();
  await page.getByRole("button", { name: "ยืนยันการลบ" }).click();
  await expect(
    page.getByText("กิจกรรมนี้มีการเช็กอินแล้ว ให้ปิดใช้งานแทนการลบ"),
  ).toBeVisible();
});

test("mentor cannot open activity admin", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/admin/activities"))?.status()).toBe(404);
});

test("form keeps typed values after a server validation error", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "จัดการกิจกรรม" }).click();
  await page.getByRole("button", { name: "เพิ่มกิจกรรม" }).click();
  await page.getByLabel("ชื่อกิจกรรม").fill("กิจกรรมเวลาผิด");
  await page.getByLabel("วันที่เริ่ม").fill("2026-11-27");
  await page.getByLabel("วันที่สิ้นสุด").fill("2026-11-30");
  await page.getByLabel("เวลาเริ่ม").fill("11:00");
  await page.getByLabel("เวลาสิ้นสุด").fill("09:00");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(
    page.getByLabel("เวลาสิ้นสุด").locator("xpath=following-sibling::p"),
  ).toBeVisible();
  await expect(page.getByLabel("ชื่อกิจกรรม")).toHaveValue("กิจกรรมเวลาผิด");
  await expect(page.getByLabel("เวลาเริ่ม")).toHaveValue("11:00");
});
