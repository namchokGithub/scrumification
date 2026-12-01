import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { purchases, shopItems } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { pgCode } from "@/lib/pg-error";
import { assertAdmin, type Actor } from "@/lib/permissions";
import { shopItemInputSchema, type ShopItemType } from "./schema";

export type ShopItemRow = {
  id: number;
  name: string;
  description: string | null;
  type: ShopItemType;
  price: number;
  imagePath: string;
  stock: number | null;
  dailyLimit: number | null;
  saleStartTime: string | null;
  saleEndTime: string | null;
  saleStartDate: string | null;
  saleEndDate: string | null;
  isActive: boolean;
  /** Has purchases: its type is frozen and it can't be deleted. */
  hasPurchases: boolean;
};

async function loadItem(id: number) {
  const row = await db.query.shopItems.findFirst({ where: eq(shopItems.id, id) });
  if (!row) throw new DomainError("NOT_FOUND", "ไม่พบไอเทม");
  return row;
}

export async function listShopItems(actor: Actor): Promise<ShopItemRow[]> {
  assertAdmin(actor);
  return db
    .select({
      id: shopItems.id,
      name: shopItems.name,
      description: shopItems.description,
      type: shopItems.type,
      price: shopItems.price,
      imagePath: shopItems.imagePath,
      stock: shopItems.stock,
      dailyLimit: shopItems.dailyLimit,
      saleStartTime: shopItems.saleStartTime,
      saleEndTime: shopItems.saleEndTime,
      saleStartDate: shopItems.saleStartDate,
      saleEndDate: shopItems.saleEndDate,
      isActive: shopItems.isActive,
      hasPurchases: sql<boolean>`EXISTS (SELECT 1 FROM purchases p WHERE p.shop_item_id = ${sql.identifier("shop_items")}.${sql.identifier("id")})`,
    })
    .from(shopItems)
    .orderBy(asc(shopItems.type), asc(shopItems.name));
}

export async function createShopItem(actor: Actor, input: unknown): Promise<{ id: number }> {
  assertAdmin(actor);
  const data = shopItemInputSchema.parse(input);
  const [row] = await db.insert(shopItems).values(data).returning({ id: shopItems.id });
  return { id: row.id };
}

/** Stock the edit form was rendered with; "" / missing means the form didn't show stock. */
const expectedStockSchema = z
  .unknown()
  .transform((v) => (v === "" || v === null || v === undefined ? null : Number(v)))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0), "ข้อมูลไม่ถูกต้อง");

export async function updateShopItem(actor: Actor, id: number, input: unknown): Promise<void> {
  assertAdmin(actor);
  const data = shopItemInputSchema.parse(input);
  const expectedStock = expectedStockSchema.parse((input as { expectedStock?: unknown } | null)?.expectedStock);
  await loadItem(id);
  await db.transaction(async (tx) => {
    // Lock the item so purchases can't slip between these checks and the update.
    const [current] = await tx.select().from(shopItems).where(eq(shopItems.id, id)).for("update");
    if (!current) throw new DomainError("NOT_FOUND", "ไม่พบไอเทม");
    if (data.type !== current.type && (await tx.$count(purchases, eq(purchases.shopItemId, id))) > 0) {
      throw new DomainError("CONFLICT", "เปลี่ยนประเภทของไอเทมที่มีการซื้อแล้วไม่ได้");
    }
    // Stock is an absolute value; refuse if it moved since the form was opened, so sold units aren't restored.
    if (current.type === "special" && expectedStock !== null && current.stock !== expectedStock) {
      throw new DomainError("CONFLICT", "สต็อกเปลี่ยนไปแล้ว กรุณาโหลดหน้าใหม่");
    }
    await tx
      .update(shopItems)
      .set({ ...data, updatedAt: sql`now()` })
      .where(eq(shopItems.id, id));
  });
}

export async function setShopItemActive(actor: Actor, id: number, isActive: boolean): Promise<void> {
  assertAdmin(actor);
  if (typeof isActive !== "boolean") throw new DomainError("VALIDATION", "ข้อมูลไม่ถูกต้อง");
  await loadItem(id);
  await db
    .update(shopItems)
    .set({ isActive, updatedAt: sql`now()` })
    .where(eq(shopItems.id, id));
}

export async function deleteShopItem(actor: Actor, id: number): Promise<void> {
  assertAdmin(actor);
  await loadItem(id);
  try {
    await db.delete(shopItems).where(eq(shopItems.id, id));
  } catch (e) {
    if (pgCode(e) === "23503") {
      throw new DomainError("CONFLICT", "ไอเทมนี้มีการซื้อแล้ว ให้ปิดใช้งานแทนการลบ");
    }
    throw e;
  }
}
