import { and, asc, desc, eq, ne, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Db, type Tx } from "@/db/client";
import { itemUseRequests, purchases, shopItems, teams, users } from "@/db/schema";
import { assertAdmin, type Actor } from "@/lib/permissions";
import { bangkokDate, bangkokTime } from "@/lib/time";
import type { ShopItemType } from "./schema";

/**
 * Team inventory of one item = bought quantity − requests that are pending or approved
 * (spec 6.6). `itemId` may be a column expression of an outer query.
 */
export function inventoryExpr(teamId: number, itemId: SQL | number): SQL<number> {
  return sql<number>`(
    (SELECT COALESCE(SUM(${purchases.quantity}), 0) FROM ${purchases}
      WHERE ${purchases.teamId} = ${teamId} AND ${purchases.shopItemId} = ${itemId})
    - (SELECT COUNT(*) FROM ${itemUseRequests}
      WHERE ${itemUseRequests.teamId} = ${teamId} AND ${itemUseRequests.shopItemId} = ${itemId}
        AND ${itemUseRequests.status} IN ('requested', 'approved'))
  )`.mapWith(Number);
}

/** Units of a daily item sold to all teams on `saleDate`. */
export async function soldOn(exec: Db | Tx, shopItemId: number, saleDate: string): Promise<number> {
  const [row] = await exec
    .select({ sold: sql<number>`COALESCE(SUM(${purchases.quantity}), 0)`.mapWith(Number) })
    .from(purchases)
    .where(and(eq(purchases.shopItemId, shopItemId), eq(purchases.saleDate, saleDate)));
  return row.sold;
}

// Fully qualified so it never resolves to a subquery's own column.
const outerItemId = sql`${sql.identifier("shop_items")}.${sql.identifier("id")}`;

export type ShopItemView = {
  id: number;
  name: string;
  description: string | null;
  type: ShopItemType;
  price: number;
  imagePath: string;
  stock: number | null;
  dailyLimit: number | null;
  soldToday: number;
  saleStartTime: string | null;
  saleEndTime: string | null;
  onSale: boolean;
  owned: number;
};

export async function listShopForTeam(teamId: number, now: Date): Promise<ShopItemView[]> {
  const today = bangkokDate(now);
  const time = bangkokTime(now);
  const rows = await db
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
      soldToday: sql<number>`(SELECT COALESCE(SUM(${purchases.quantity}), 0) FROM ${purchases}
        WHERE ${purchases.shopItemId} = ${outerItemId} AND ${purchases.saleDate} = ${today})`.mapWith(Number),
      owned: inventoryExpr(teamId, outerItemId),
    })
    .from(shopItems)
    .where(eq(shopItems.isActive, true))
    .orderBy(asc(shopItems.type), asc(shopItems.name));
  return rows.map(({ saleStartDate, saleEndDate, ...r }) => ({
    ...r,
    onSale:
      r.type === "common" ||
      (r.type === "special" && (r.stock ?? 0) > 0) ||
      (r.type === "daily" &&
        (saleStartDate === null || today >= saleStartDate) &&
        (saleEndDate === null || today <= saleEndDate) &&
        time >= r.saleStartTime! &&
        time <= r.saleEndTime! &&
        r.soldToday < r.dailyLimit!),
  }));
}

export type InventoryRow = {
  shopItemId: number;
  name: string;
  type: ShopItemType;
  imagePath: string;
  owned: number;
  pending: number;
};

export async function listInventory(teamId: number): Promise<InventoryRow[]> {
  const rows = await db
    .select({
      shopItemId: shopItems.id,
      name: shopItems.name,
      type: shopItems.type,
      imagePath: shopItems.imagePath,
      owned: inventoryExpr(teamId, outerItemId),
      pending: sql<number>`(SELECT COUNT(*) FROM ${itemUseRequests}
        WHERE ${itemUseRequests.teamId} = ${teamId} AND ${itemUseRequests.shopItemId} = ${outerItemId}
          AND ${itemUseRequests.status} = 'requested')`.mapWith(Number),
    })
    .from(shopItems)
    .orderBy(asc(shopItems.name));
  return rows.filter((r) => r.owned > 0 || r.pending > 0);
}

export type ItemRequestRow = {
  id: number;
  teamName: string;
  itemName: string;
  requestedByName: string;
  requestedAt: Date;
  status: "requested" | "approved" | "rejected";
  decidedByName: string | null;
  decidedAt: Date | null;
  rejectReason: string | null;
};

export async function listItemRequests(actor: Actor): Promise<{ pending: ItemRequestRow[]; history: ItemRequestRow[] }> {
  assertAdmin(actor);
  const requester = alias(users, "requester");
  const decider = alias(users, "decider");
  const base = () =>
    db
      .select({
        id: itemUseRequests.id,
        teamName: teams.name,
        itemName: shopItems.name,
        requestedByName: requester.name,
        requestedAt: itemUseRequests.requestedAt,
        status: itemUseRequests.status,
        decidedByName: decider.name,
        decidedAt: itemUseRequests.decidedAt,
        rejectReason: itemUseRequests.rejectReason,
      })
      .from(itemUseRequests)
      .innerJoin(teams, eq(teams.id, itemUseRequests.teamId))
      .innerJoin(shopItems, eq(shopItems.id, itemUseRequests.shopItemId))
      .innerJoin(requester, eq(requester.id, itemUseRequests.requestedBy))
      .leftJoin(decider, eq(decider.id, itemUseRequests.decidedBy));
  const [pending, history] = await Promise.all([
    base()
      .where(eq(itemUseRequests.status, "requested"))
      .orderBy(asc(itemUseRequests.requestedAt), asc(itemUseRequests.id)),
    base()
      .where(ne(itemUseRequests.status, "requested"))
      .orderBy(desc(itemUseRequests.decidedAt), desc(itemUseRequests.id))
      .limit(100),
  ]);
  return { pending, history };
}
