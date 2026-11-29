import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("admin creates a special item", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "จัดการร้านค้า" }).click();
  await page.getByRole("button", { name: "เพิ่มไอเทม" }).click();
  await page.getByLabel("ชื่อไอเทม").fill("ไอเทม E2E");
  await page.getByLabel("ประเภท").selectOption({ label: "พิเศษ" });
  await page.getByLabel("ราคา").fill("10");
  await page.getByLabel("สต็อก").fill("3");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByRole("row", { name: /ไอเทม E2E/ })).toContainText("สต็อก 3");
});

test("bought item cannot be deleted", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/shop");
  await page.getByRole("row", { name: /บัตรผ่านด่วน/ }).getByRole("button", { name: "ลบ" }).click();
  await page.getByRole("button", { name: "ยืนยันการลบ" }).click();
  await expect(page.getByText("ไอเทมนี้มีการซื้อแล้ว ให้ปิดใช้งานแทนการลบ")).toBeVisible();
});

test("admin rejects a request with a reason", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "คำขอใช้ไอเทม" }).click();
  await page.getByRole("row", { name: /มกุล 2.*คำใบ้พิเศษ/ }).getByRole("button", { name: "ปฏิเสธ" }).click();
  await page.getByLabel("เหตุผล (ไม่บังคับ)").fill("ทดสอบ");
  await page.getByRole("button", { name: "ยืนยันการปฏิเสธ" }).click();
  const history = page.getByRole("region", { name: "ประวัติ" });
  await expect(history.getByRole("row", { name: /มกุล 2.*คำใบ้พิเศษ.*ปฏิเสธ.*ทดสอบ/ })).toBeVisible();
});

test("mentor cannot open shop admin pages", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/admin/shop"))?.status()).toBe(404);
  expect((await page.goto("/admin/item-requests"))?.status()).toBe(404);
});
