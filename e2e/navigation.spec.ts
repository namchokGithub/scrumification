import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const main = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "เมนูหลัก" });

test("desktop header shows one row of main links and marks the current page", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await expect(main(page).getByRole("link")).toHaveText(["หน้าหลัก", "เช็กอิน", "ร้านค้า", "Leaderboard", "Kanban", "ทีมทั้งหมด", "ทีมของฉัน"]);
  await expect(main(page).getByRole("link", { name: "หน้าหลัก" })).toHaveAttribute("aria-current", "page");
  await main(page).getByRole("link", { name: "ร้านค้า" }).click();
  await expect(page).toHaveURL("/shop");
  await expect(main(page).getByRole("link", { name: "ร้านค้า" })).toHaveAttribute("aria-current", "page");
  await expect(main(page).getByRole("link", { name: "หน้าหลัก" })).not.toHaveAttribute("aria-current");
  // "ทีมของฉัน" wins over "ทีมทั้งหมด" on the player's own team page
  await main(page).getByRole("link", { name: "ทีมของฉัน" }).click();
  await expect(main(page).getByRole("link", { name: "ทีมของฉัน" })).toHaveAttribute("aria-current", "page");
  await expect(main(page).getByRole("link", { name: "ทีมทั้งหมด" })).not.toHaveAttribute("aria-current");
});

test("admins reach every admin page from a grouped admin menu", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await expect(main(page).getByRole("link")).toHaveText(["หน้าหลัก", "เช็กอิน", "ร้านค้า", "Leaderboard", "Kanban", "ทีมทั้งหมด", "รายงาน", "จัดการ"]);
  expect((await page.getByRole("banner").boundingBox())!.height).toBeLessThan(64); // one row at 1280px
  await main(page).getByRole("link", { name: "จัดการ" }).click();
  await expect(page).toHaveURL("/admin/users");
  await expect(main(page).getByRole("link", { name: "จัดการ" })).toHaveAttribute("aria-current", "page");
  const admin = page.getByRole("navigation", { name: "เมนูจัดการ" });
  await expect(admin.getByRole("link")).toHaveText([
    "ผู้ใช้", "ทีม", "กิจกรรม", "Achievement", "รางวัลพิเศษ", "รางวัลรายบุคคล", "ไอเทม", "คำขอใช้ไอเทม", "งาน",
  ]);
  await expect(admin.getByRole("link", { name: "ผู้ใช้" })).toHaveAttribute("aria-current", "page");
  await admin.getByRole("link", { name: "คำขอใช้ไอเทม" }).click();
  await expect(page.getByRole("heading", { name: "คำขอใช้ไอเทม" })).toBeVisible();
  await expect(admin.getByRole("link", { name: "คำขอใช้ไอเทม" })).toHaveAttribute("aria-current", "page");
});

test("players don't see the admin menu", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await expect(main(page).getByRole("link", { name: "จัดการ", exact: true })).toHaveCount(0);
  await expect(main(page).getByRole("link", { name: "รายงาน" })).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the menu lives behind a button and closes after choosing a page", async ({ page }) => {
    await login(page, "demo-scrummaster");
    await expect(page).toHaveURL("/");
    await expect(main(page)).toBeHidden();
    await page.getByRole("button", { name: "เปิดเมนู" }).click();
    const sheet = page.getByRole("dialog", { name: "เมนู" });
    await expect(sheet.getByRole("link", { name: "ร้านค้า" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "คำขอใช้ไอเทม" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "ออกจากระบบ" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "จัดการ", exact: true })).toHaveCount(0); // groups replace it
    await sheet.getByRole("link", { name: "ร้านค้า" }).click();
    await expect(page).toHaveURL("/shop");
    await expect(sheet).toBeHidden();
  });

  test("admin pages scroll their admin menu sideways instead of stacking it", async ({ page }) => {
    await login(page, "demo-scrummaster");
    await expect(page).toHaveURL("/");
    await page.goto("/admin/works");
    const admin = page.getByRole("navigation", { name: "เมนูจัดการ" });
    await expect(admin.getByRole("link", { name: "งาน", exact: true })).toHaveAttribute("aria-current", "page");
    const box = await admin.boundingBox();
    expect(box!.height).toBeLessThan(60);
    await expect(admin.getByRole("link", { name: "งาน", exact: true })).toBeInViewport(); // last item scrolled into view
  });
});
