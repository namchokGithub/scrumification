import { expect, test } from "@playwright/test";
import { login } from "./helpers";

async function upload(page: import("@playwright/test").Page, csv: string) {
  await page.getByRole("button", { name: "นำเข้า CSV" }).click();
  await page.getByLabel("ไฟล์ CSV").setInputFiles({ name: "users.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByRole("button", { name: "นำเข้า", exact: true }).click();
}

test("admin imports players from CSV", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/users");
  await upload(page, "name,username,password,code,team\nนำเข้า ทดสอบหนึ่ง,csv-e2e-1,password1,ทดสอบ,\nนำเข้า ทดสอบสอง,csv-e2e-2,password1\n");
  await expect(page.getByText("นำเข้าผู้ใช้ 2 คนแล้ว")).toBeVisible();
  await expect(page.getByRole("cell", { name: "csv-e2e-1", exact: true })).toBeVisible();
});

test("a CSV with a taken username imports nothing and lists the row", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/users");
  await upload(page, "name,username,password\nไม่ควรถูกสร้าง,csv-e2e-skip,password1\nซ้ำ,p0-1,password1\n");
  await expect(page.getByRole("list", { name: "ข้อผิดพลาด" })).toContainText("แถว 3: ชื่อผู้ใช้ p0-1 มีอยู่ในระบบแล้ว");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("cell", { name: "csv-e2e-skip", exact: true })).toHaveCount(0);
});

test("an oversized file is refused in the browser before upload", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "นำเข้า CSV" }).click();
  await page.getByLabel("ไฟล์ CSV").setInputFiles({
    name: "big.csv",
    mimeType: "text/csv",
    buffer: Buffer.alloc(1_200_000, "a"), // over Next's 1 MB action body limit too
  });
  await expect(page.getByText("ไฟล์ใหญ่เกินไป (สูงสุด 200 KB)")).toBeVisible();
  await expect(page.getByRole("button", { name: "นำเข้า", exact: true })).toBeDisabled();
});
