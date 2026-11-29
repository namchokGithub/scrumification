import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Db, type Tx } from "@/db/client";
import { itemUseRequests, purchases, shopItems, teams } from "@/db/schema";
import { postLedger } from "@/features/points/ledger";
import { DomainError } from "@/lib/errors";
import { assertAdmin, canActOnTeam, type Actor } from "@/lib/permissions";
import { bangkokDate, bangkokTime } from "@/lib/time";
import { inventoryExpr, soldOn } from "./queries";

type Opts = { now?: Date; db?: Db | Tx };

const id = z.coerce.number().int().positive();
const QTY_MSG = "จำนวนต้องเป็นจำนวนเต็ม 1–100";
const buyInput = z.object({
  teamId: id,
  shopItemId: id,
  quantity: z.coerce.number({ message: QTY_MSG }).int(QTY_MSG).min(1, QTY_MSG).max(100, QTY_MSG),
});

const hhmm = (t: string) => t.slice(0, 5);

async function assertTeam(exec: Db | Tx, teamId: number) {
  const team = await exec.query.teams.findFirst({ where: eq(teams.id, teamId) });
  if (!team) throw new DomainError("VALIDATION", "ไม่พบทีมที่เลือก");
}

async function assertItem(exec: Db | Tx, shopItemId: number) {
  const item = await exec.query.shopItems.findFirst({ where: eq(shopItems.id, shopItemId) });
  if (!item) throw new DomainError("NOT_FOUND", "ไม่พบไอเทม");
  return item;
}

const lockTeam = (tx: Tx, teamId: number) =>
  tx.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).for("update");

export async function buyItem(
  actor: Actor,
  input: unknown,
  opts: Opts = {},
): Promise<{ purchaseId: number; balance: string }> {
  const exec = opts.db ?? db;
  const now = opts.now ?? new Date();
  const { teamId, shopItemId, quantity } = buyInput.parse(input);
  await assertTeam(exec, teamId);
  if (!canActOnTeam(actor, teamId)) {
    throw new DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์ซื้อให้ทีมนี้");
  }
  await assertItem(exec, shopItemId);

  return exec.transaction(async (tx) => {
    // Lock order is always team → item (spec 5).
    await lockTeam(tx, teamId);
    const [item] = await tx.select().from(shopItems).where(eq(shopItems.id, shopItemId)).for("update");
    if (!item.isActive) throw new DomainError("VALIDATION", "ไอเทมนี้ปิดการขายแล้ว");
    const today = bangkokDate(now);

    if (item.type === "daily") {
      if ((item.saleStartDate && today < item.saleStartDate) || (item.saleEndDate && today > item.saleEndDate)) {
        throw new DomainError("VALIDATION", "ไอเทมนี้ไม่อยู่ในช่วงวันที่ขาย");
      }
      const time = bangkokTime(now);
      if (time < item.saleStartTime! || time > item.saleEndTime!) {
        throw new DomainError(
          "VALIDATION",
          `ไอเทมนี้ขายเฉพาะ ${hhmm(item.saleStartTime!)}–${hhmm(item.saleEndTime!)}`,
        );
      }
      const left = item.dailyLimit! - (await soldOn(tx, shopItemId, today));
      if (quantity > left) {
        throw new DomainError(
          "CONFLICT",
          left <= 0 ? "ไอเทมนี้วันนี้ขายหมดแล้ว" : `ไอเทมนี้วันนี้เหลือ ${left} ชิ้น`,
        );
      }
    }
    if (item.type === "special" && item.stock! < quantity) {
      throw new DomainError("CONFLICT", item.stock! <= 0 ? "ไอเทมนี้หมดแล้ว" : `ไอเทมนี้เหลือ ${item.stock} ชิ้น`);
    }

    const [purchase] = await tx
      .insert(purchases)
      .values({ teamId, shopItemId, quantity, unitPrice: item.price, boughtBy: actor.id, boughtAt: now, saleDate: today })
      .returning({ id: purchases.id });
    const { balance } = await postLedger(tx, {
      teamId,
      createdBy: actor.id,
      rows: [{ kind: "purchase", amount: sql`-(${item.price}::numeric * ${quantity})`, purchaseId: purchase.id }],
      insufficientMessage: "แต้มไม่พอ",
      now,
    });
    if (item.type === "special") {
      await tx
        .update(shopItems)
        .set({ stock: sql`${shopItems.stock} - ${quantity}` })
        .where(eq(shopItems.id, shopItemId));
    }
    return { purchaseId: purchase.id, balance };
  });
}

const requestInput = z.object({ teamId: id, shopItemId: id });

export async function requestItemUse(actor: Actor, input: unknown, opts: Opts = {}): Promise<{ id: number }> {
  const exec = opts.db ?? db;
  const now = opts.now ?? new Date();
  const { teamId, shopItemId } = requestInput.parse(input);
  await assertTeam(exec, teamId);
  if (!canActOnTeam(actor, teamId)) {
    throw new DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์ขอใช้ไอเทมของทีมนี้");
  }
  await assertItem(exec, shopItemId);
  return exec.transaction(async (tx) => {
    // The team lock serializes requests, so inventory can't be over-requested.
    await lockTeam(tx, teamId);
    const [{ owned }] = await tx
      .select({ owned: inventoryExpr(teamId, shopItemId) })
      .from(teams)
      .where(eq(teams.id, teamId));
    if (owned <= 0) throw new DomainError("CONFLICT", "ไม่มีไอเทมนี้ในคลัง");
    const [row] = await tx
      .insert(itemUseRequests)
      .values({ teamId, shopItemId, requestedBy: actor.id, requestedAt: now })
      .returning({ id: itemUseRequests.id });
    return { id: row.id };
  });
}

const decideInput = z.object({
  decision: z.enum(["approved", "rejected"]),
  reason: z
    .string()
    .nullish()
    .transform((v) => v?.trim() || null)
    .refine((v) => v === null || v.length <= 500, "เหตุผลยาวเกินไป"),
});

export async function decideItemUse(actor: Actor, requestId: number, input: unknown, opts: Opts = {}): Promise<void> {
  assertAdmin(actor);
  const exec = opts.db ?? db;
  const now = opts.now ?? new Date();
  const { decision, reason } = decideInput.parse(input);
  // Conditional update: only one decision can win, even when two admins click at once.
  const updated = await exec
    .update(itemUseRequests)
    .set({
      status: decision,
      decidedBy: actor.id,
      decidedAt: now,
      rejectReason: decision === "rejected" ? reason : null,
    })
    .where(and(eq(itemUseRequests.id, requestId), eq(itemUseRequests.status, "requested")))
    .returning({ id: itemUseRequests.id });
  if (updated.length > 0) return;
  const exists = await exec.$count(itemUseRequests, eq(itemUseRequests.id, requestId));
  throw exists > 0
    ? new DomainError("CONFLICT", "คำขอนี้ถูกตัดสินแล้ว")
    : new DomainError("NOT_FOUND", "ไม่พบคำขอ");
}

export type Decision = {
  id: number;
  itemName: string;
  status: "approved" | "rejected";
  rejectReason: string | null;
  decidedAt: Date;
};

/**
 * Returns the team's decided requests not seen yet and marks them seen. Only the team's own
 * players and mentors consume them; admins and product owners viewing the team get [].
 */
export async function takeUnseenDecisions(actor: Actor, teamId: number, opts: { now?: Date } = {}): Promise<Decision[]> {
  const member = (actor.role === "player" || actor.role === "mentor") && actor.teamId === teamId;
  if (!member) return [];
  const marked = await db
    .update(itemUseRequests)
    .set({ seenAt: opts.now ?? new Date() })
    .where(
      and(
        eq(itemUseRequests.teamId, teamId),
        ne(itemUseRequests.status, "requested"),
        isNull(itemUseRequests.seenAt),
      ),
    )
    .returning({ id: itemUseRequests.id });
  if (marked.length === 0) return [];
  const rows = await db
    .select({
      id: itemUseRequests.id,
      itemName: shopItems.name,
      status: itemUseRequests.status,
      rejectReason: itemUseRequests.rejectReason,
      decidedAt: itemUseRequests.decidedAt,
    })
    .from(itemUseRequests)
    .innerJoin(shopItems, eq(shopItems.id, itemUseRequests.shopItemId))
    .where(inArray(itemUseRequests.id, marked.map((m) => m.id)))
    .orderBy(desc(itemUseRequests.decidedAt), desc(itemUseRequests.id));
  return rows.map((r) => ({ ...r, status: r.status as Decision["status"], decidedAt: r.decidedAt! }));
}
