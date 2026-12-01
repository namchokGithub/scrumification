import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { purchases, shopItems, teams, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import type { Actor } from "@/lib/permissions";
import {
  createShopItem,
  deleteShopItem,
  listShopItems,
  setShopItemActive,
  updateShopItem,
} from "./items-service";

let admin: Actor, mentor: Actor;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const sm = await u("demo-scrummaster"),
    m = await u("demo-mentor");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor = { id: m.id, role: "mentor", teamId: m.teamId };
});
const daily = {
  name: "ไอเทมรายวัน",
  description: "",
  type: "daily",
  price: "40",
  stock: "",
  dailyLimit: "2",
  saleStartTime: "12:00",
  saleEndTime: "13:00",
  saleStartDate: "",
  saleEndDate: "",
};
async function buyDirect(itemId: number) {
  const t = (await db.query.teams.findFirst({ where: eq(teams.displayOrder, 9) }))!;
  await db.insert(purchases).values({
    teamId: t.id, shopItemId: itemId, quantity: 1, unitPrice: 40, boughtBy: admin.id, boughtAt: new Date(), saleDate: "2026-11-29",
  });
}

test("non-admin is forbidden everywhere", async () => {
  const { id } = await createShopItem(admin, daily);
  await expect(listShopItems(mentor)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(createShopItem(mentor, daily)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(updateShopItem(mentor, id, daily)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(setShopItemActive(mentor, id, false)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteShopItem(mentor, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("admin creates, updates price and toggles", async () => {
  const { id } = await createShopItem(admin, daily);
  await updateShopItem(admin, id, { ...daily, price: "45" });
  await setShopItemActive(admin, id, false);
  expect((await listShopItems(admin)).find((i) => i.id === id)).toMatchObject({
    price: 45, dailyLimit: 2, saleStartTime: "12:00:00", imagePath: "/images/items/daily.png", isActive: false,
  });
  await expect(setShopItemActive(admin, id, "false" as unknown as boolean)).rejects.toMatchObject({ code: "VALIDATION" });
});

test("bought item cannot be deleted or change type, but price can change", async () => {
  const { id } = await createShopItem(admin, daily);
  await buyDirect(id);
  await expect(deleteShopItem(admin, id)).rejects.toMatchObject({
    code: "CONFLICT", message: "ไอเทมนี้มีการซื้อแล้ว ให้ปิดใช้งานแทนการลบ",
  });
  await expect(updateShopItem(admin, id, { ...daily, type: "common" })).rejects.toMatchObject({
    code: "CONFLICT", message: "เปลี่ยนประเภทของไอเทมที่มีการซื้อแล้วไม่ได้",
  });
  await expect(updateShopItem(admin, id, { ...daily, price: "99" })).resolves.toBeUndefined();
});

test("unbought item can be deleted; unknown id is NOT_FOUND", async () => {
  const { id } = await createShopItem(admin, daily);
  await deleteShopItem(admin, id);
  expect(await db.$count(shopItems, eq(shopItems.id, id))).toBe(0);
  await expect(deleteShopItem(admin, id)).rejects.toMatchObject({ code: "NOT_FOUND", message: "ไม่พบไอเทม" });
  await expect(updateShopItem(admin, id, daily)).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(setShopItemActive(admin, id, true)).rejects.toMatchObject({ code: "NOT_FOUND" });
});

test("editing a special item with a stale stock baseline is refused, so sold units aren't restored", async () => {
  const special = { ...daily, type: "special", stock: "2", dailyLimit: "", saleStartTime: "", saleEndTime: "" };
  const { id } = await createShopItem(admin, special);
  await db.update(shopItems).set({ stock: 0 }).where(eq(shopItems.id, id)); // two units sold meanwhile
  await expect(
    updateShopItem(admin, id, { ...special, description: "แก้คำผิด", expectedStock: "2" }),
  ).rejects.toMatchObject({ code: "CONFLICT", message: "สต็อกเปลี่ยนไปแล้ว กรุณาโหลดหน้าใหม่" });
  expect((await db.query.shopItems.findFirst({ where: eq(shopItems.id, id) }))!.stock).toBe(0);
  await expect(
    updateShopItem(admin, id, { ...special, stock: "5", expectedStock: "0" }),
  ).resolves.toBeUndefined();
  expect((await db.query.shopItems.findFirst({ where: eq(shopItems.id, id) }))!.stock).toBe(5);
});

test("list tells which items have purchases", async () => {
  const { id } = await createShopItem(admin, daily);
  const list = await listShopItems(admin);
  expect(list.find((i) => i.name === "บัตรผ่านด่วน")).toMatchObject({ hasPurchases: true });
  expect(list.find((i) => i.id === id)).toMatchObject({ hasPurchases: false });
});
