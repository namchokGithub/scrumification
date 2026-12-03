import { expect, type Page } from "@playwright/test";

export async function login(page: Page, username: string, password = "demo1234") {
  await page.goto("/login");
  await page.getByLabel("ชื่อผู้ใช้").fill(username);
  await page.getByLabel("รหัสผ่าน").fill(password);
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
}

/** Opens an admin page through the header's "จัดการ" link and the admin menu. */
export async function openAdmin(page: Page, label: string) {
  await page.getByRole("navigation", { name: "เมนูหลัก" }).getByRole("link", { name: "จัดการ", exact: true }).click();
  const link = page.getByRole("navigation", { name: "เมนูจัดการ" }).getByRole("link", { name: label, exact: true });
  await link.click();
  await expect(link).toHaveAttribute("aria-current", "page"); // navigation finished
}
