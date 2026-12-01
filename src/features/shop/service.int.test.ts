import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";
import { ZodError } from "zod";
import { db } from "@/db/client";
import { itemUseRequests, purchases, shopItems } from "@/db/schema";
import { assertLedgerConsistent } from "@/features/points/invariant";
import { setShopItemActive } from "./items-service";
import { listInventory, listItemRequests } from "./queries";
import { buyItem, decideItemUse, listUnseenDecisions, markDecisionsSeen, requestItemUse } from "./service";
import { backendPid, blockedByOrTimeout, gate } from "@/test/race";
import { at, balanceOf, shopFixture } from "./test-setup";

let f: Awaited<ReturnType<typeof shopFixture>>;
beforeEach(async () => {
  f = await shopFixture();
});
const stockOf = async (id: number) => (await db.query.shopItems.findFirst({ where: eq(shopItems.id, id) }))!.stock;

describe("buyItem", () => {
  const now = at("2026-11-29T10:00:00");

  test("common purchase deducts price × quantity through the ledger", async () => {
    expect(await buyItem(f.mentor9, { teamId: f.team9, shopItemId: f.common, quantity: 3 }, { now })).toMatchObject({
      balance: "70.0000",
    });
    const [p] = await db.select().from(purchases).where(eq(purchases.teamId, f.team9));
    expect(p).toMatchObject({ quantity: 3, unitPrice: 10, saleDate: "2026-11-29" });
    await assertLedgerConsistent(db);
  });

  test("player and mentor buy only for own team; product owner cannot buy", async () => {
    await expect(buyItem(f.mentor0, { teamId: f.team9, shopItemId: f.common, quantity: 1 }, { now })).rejects.toMatchObject({
      code: "FORBIDDEN", message: "คุณไม่มีสิทธิ์ซื้อให้ทีมนี้",
    });
    await expect(buyItem(f.po, { teamId: f.team9, shopItemId: f.common, quantity: 1 }, { now })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(buyItem(f.player9, { teamId: f.team9, shopItemId: f.common, quantity: 1 }, { now })).resolves.toBeDefined();
  });

  test("not enough points: nothing is written", async () => {
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: f.common, quantity: 11 }, { now })).rejects.toMatchObject({
      code: "CONFLICT", message: "แต้มไม่พอ",
    });
    expect(await db.$count(purchases, eq(purchases.teamId, f.team9))).toBe(0);
    expect(await balanceOf(f.team9)).toBe("100.0000");
  });

  test("not enough points for a special item leaves the stock alone", async () => {
    await db.update(shopItems).set({ price: 1000 }).where(eq(shopItems.id, f.special));
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: f.special, quantity: 1 }, { now })).rejects.toMatchObject({ message: "แต้มไม่พอ" });
    expect(await stockOf(f.special)).toBe(1);
  });

  test("special stock decreases and cannot oversell", async () => {
    await buyItem(f.admin, { teamId: f.team9, shopItemId: f.special, quantity: 1 }, { now });
    expect(await stockOf(f.special)).toBe(0);
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: f.special, quantity: 1 }, { now })).rejects.toMatchObject({
      code: "CONFLICT", message: "ไอเทมนี้หมดแล้ว",
    });
    await db.update(shopItems).set({ stock: 2 }).where(eq(shopItems.id, f.special));
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: f.special, quantity: 3 }, { now })).rejects.toMatchObject({
      message: "ไอเทมนี้เหลือ 2 ชิ้น",
    });
  });

  test("two teams racing for the last special item: exactly one wins", async () => {
    const r = await Promise.allSettled([
      buyItem(f.admin, { teamId: f.team9, shopItemId: f.special, quantity: 1 }, { now }),
      buyItem(f.admin, { teamId: f.team8, shopItemId: f.special, quantity: 1 }, { now }),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(f.special)).toBe(0);
    expect(await db.$count(purchases, eq(purchases.shopItemId, f.special))).toBe(1);
    await assertLedgerConsistent(db);
  });

  test("daily sells only inside the Bangkok window and up to the limit across all teams", async () => {
    await expect(
      buyItem(f.admin, { teamId: f.team9, shopItemId: f.daily, quantity: 1 }, { now: at("2026-11-29T11:59:59") }),
    ).rejects.toMatchObject({ code: "VALIDATION", message: "ไอเทมนี้ขายเฉพาะ 12:00–13:00" });
    await expect(
      buyItem(f.admin, { teamId: f.team9, shopItemId: f.daily, quantity: 1 }, { now: at("2026-11-29T13:00:01") }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    const noon = at("2026-11-29T12:30:00");
    await buyItem(f.admin, { teamId: f.team9, shopItemId: f.daily, quantity: 1 }, { now: noon });
    await expect(buyItem(f.admin, { teamId: f.team8, shopItemId: f.daily, quantity: 2 }, { now: noon })).rejects.toMatchObject({
      code: "CONFLICT", message: "ไอเทมนี้วันนี้เหลือ 1 ชิ้น",
    });
    await buyItem(f.admin, { teamId: f.team8, shopItemId: f.daily, quantity: 1 }, { now: at("2026-11-29T13:00:00") });
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: f.daily, quantity: 1 }, { now: noon })).rejects.toMatchObject({
      message: "ไอเทมนี้วันนี้ขายหมดแล้ว",
    });
    // 2026-11-30 05:00 UTC = 12:00 Bangkok on the 30th: a new sales day
    await expect(
      buyItem(f.admin, { teamId: f.team9, shopItemId: f.daily, quantity: 2 }, { now: new Date("2026-11-30T05:00:00Z") }),
    ).resolves.toBeDefined();
  });

  test("daily sale dates are enforced when set", async () => {
    await db.update(shopItems).set({ saleStartDate: "2026-12-01", saleEndDate: "2026-12-05" }).where(eq(shopItems.id, f.daily));
    await expect(
      buyItem(f.admin, { teamId: f.team9, shopItemId: f.daily, quantity: 1 }, { now: at("2026-11-29T12:30:00") }),
    ).rejects.toMatchObject({ code: "VALIDATION", message: "ไอเทมนี้ไม่อยู่ในช่วงวันที่ขาย" });
  });

  test("racing for the last daily unit: exactly one wins", async () => {
    await db.update(shopItems).set({ dailyLimit: 1 }).where(eq(shopItems.id, f.daily));
    const noon = at("2026-11-29T12:30:00");
    const r = await Promise.allSettled([
      buyItem(f.admin, { teamId: f.team9, shopItemId: f.daily, quantity: 1 }, { now: noon }),
      buyItem(f.admin, { teamId: f.team8, shopItemId: f.daily, quantity: 1 }, { now: noon }),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await db.$count(purchases, eq(purchases.shopItemId, f.daily))).toBe(1);
  });

  test("inactive item cannot be bought", async () => {
    await setShopItemActive(f.admin, f.common, false);
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: f.common, quantity: 1 }, { now })).rejects.toMatchObject({
      code: "VALIDATION", message: "ไอเทมนี้ปิดการขายแล้ว",
    });
  });

  test("unknown team, unknown item, bad quantity", async () => {
    await expect(buyItem(f.admin, { teamId: 999999, shopItemId: f.common, quantity: 1 }, { now })).rejects.toMatchObject({
      code: "VALIDATION", message: "ไม่พบทีมที่เลือก",
    });
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: 999999, quantity: 1 }, { now })).rejects.toMatchObject({
      code: "NOT_FOUND", message: "ไม่พบไอเทม",
    });
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: f.common, quantity: 0 }, { now })).rejects.toBeInstanceOf(ZodError);
    await expect(buyItem(f.admin, { teamId: f.team9, shopItemId: f.common, quantity: 101 }, { now })).rejects.toBeInstanceOf(ZodError);
  });
});

describe("item use requests", () => {
  const now = at("2026-11-29T10:00:00");
  beforeEach(async () => {
    await buyItem(f.admin, { teamId: f.team9, shopItemId: f.common, quantity: 2 }, { now });
  });
  const request = (actor = f.mentor9) => requestItemUse(actor, { teamId: f.team9, shopItemId: f.common }, { now });

  test("can request only as many as the inventory holds; rejecting returns one", async () => {
    const first = await request();
    await request();
    await expect(request()).rejects.toMatchObject({ code: "CONFLICT", message: "ไม่มีไอเทมนี้ในคลัง" });
    await decideItemUse(f.admin, first.id, { decision: "rejected", reason: "  ยังไม่ถึงเวลา  " }, { now });
    await expect(request()).resolves.toBeDefined();
    const [r] = await db.select().from(itemUseRequests).where(eq(itemUseRequests.id, first.id));
    expect(r).toMatchObject({ status: "rejected", rejectReason: "ยังไม่ถึงเวลา", decidedBy: f.admin.id });
  });

  test("a decided request cannot be decided again; unknown id is NOT_FOUND", async () => {
    const { id } = await request();
    await decideItemUse(f.admin, id, { decision: "approved" }, { now });
    await expect(decideItemUse(f.admin, id, { decision: "approved" }, { now })).rejects.toMatchObject({
      code: "CONFLICT", message: "คำขอนี้ถูกตัดสินแล้ว",
    });
    await expect(decideItemUse(f.admin, id, { decision: "rejected" }, { now })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(decideItemUse(f.admin, 999999, { decision: "approved" }, { now })).rejects.toMatchObject({
      code: "NOT_FOUND", message: "ไม่พบคำขอ",
    });
  });

  test("approving keeps the item out of inventory", async () => {
    const { id } = await request();
    await decideItemUse(f.admin, id, { decision: "approved" }, { now });
    expect((await listInventory(f.team9)).find((i) => i.shopItemId === f.common)).toMatchObject({ owned: 1, pending: 0 });
  });

  test("concurrent decisions on one request: exactly one wins", async () => {
    const { id } = await request();
    const r = await Promise.allSettled([
      decideItemUse(f.admin, id, { decision: "approved" }, { now }),
      decideItemUse(f.admin, id, { decision: "rejected" }, { now }),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });

  test("concurrent requests never exceed the inventory", async () => {
    const r = await Promise.allSettled([request(), request(), request()]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(2);
    expect((await listInventory(f.team9)).find((i) => i.shopItemId === f.common)).toMatchObject({ owned: 0, pending: 2 });
  });

  test("other teams, product owner and mentors cannot request or decide", async () => {
    await expect(request(f.mentor0)).rejects.toMatchObject({ code: "FORBIDDEN", message: "คุณไม่มีสิทธิ์ขอใช้ไอเทมของทีมนี้" });
    await expect(request(f.po)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const { id } = await request(f.player9);
    await expect(decideItemUse(f.mentor9, id, { decision: "approved" }, { now })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  test("an item no longer on sale can still be used", async () => {
    await setShopItemActive(f.admin, f.common, false);
    await expect(request()).resolves.toBeDefined();
  });

  test("reading decisions doesn't consume them; only team members can mark them seen", async () => {
    const a = await request();
    const b = await request();
    await decideItemUse(f.admin, a.id, { decision: "approved" }, { now });
    await decideItemUse(f.admin, b.id, { decision: "rejected", reason: "ไม่ผ่าน" }, { now: at("2026-11-29T10:05:00") });
    expect(await listUnseenDecisions(f.admin, f.team9)).toEqual([]);
    const shown = await listUnseenDecisions(f.player9, f.team9);
    expect(shown.map((d) => [d.itemName, d.status, d.rejectReason])).toEqual([
      ["ทดสอบ common", "rejected", "ไม่ผ่าน"],
      ["ทดสอบ common", "approved", null],
    ]);
    // Reading again (e.g. a failed render, a prefetch) still returns them.
    expect(await listUnseenDecisions(f.mentor9, f.team9)).toHaveLength(2);
    // Admins and other teams' members can't mark them.
    await markDecisionsSeen(f.admin, f.team9, shown.map((d) => d.id));
    await markDecisionsSeen(f.mentor0, f.team9, shown.map((d) => d.id));
    expect(await listUnseenDecisions(f.player9, f.team9)).toHaveLength(2);
    // A member marks only the ids they were shown.
    await markDecisionsSeen(f.player9, f.team9, [shown[0].id]);
    expect((await listUnseenDecisions(f.player9, f.team9)).map((d) => d.id)).toEqual([shown[1].id]);
  });

  test("pending requests and other teams' ids are never marked seen", async () => {
    const pending = await request();
    await markDecisionsSeen(f.player9, f.team9, [pending.id]);
    await decideItemUse(f.admin, pending.id, { decision: "approved" }, { now });
    expect(await listUnseenDecisions(f.player9, f.team9)).toHaveLength(1);
    await markDecisionsSeen(f.mentor0, f.mentor0.teamId!, [pending.id]); // mentor of team 0 passing team 9's id
    expect(await listUnseenDecisions(f.player9, f.team9)).toHaveLength(1);
  });

  test("admin request list splits pending and history; non-admin forbidden", async () => {
    const a = await request();
    await request();
    await decideItemUse(f.admin, a.id, { decision: "approved" }, { now });
    const { pending, history } = await listItemRequests(f.admin);
    expect(pending.filter((r) => r.teamName === "มกุล 9")).toHaveLength(1);
    expect(history.find((r) => r.id === a.id)).toMatchObject({ status: "approved", decidedByName: "ScrumMaster ตัวอย่าง", itemName: "ทดสอบ common" });
    await expect(listItemRequests(f.mentor9)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

test("D3: buying an item that is being deleted says it's gone", async () => {
  const now = at("2026-11-29T10:00:00");
  const locked = gate(), commit = gate();
  let pid = 0;
  const deleting = db.transaction(async (tx) => {
    await tx.delete(shopItems).where(eq(shopItems.id, f.common));
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  const buying = buyItem(f.mentor9, { teamId: f.team9, shopItemId: f.common, quantity: 1 }, { now });
  buying.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  commit.open();
  await deleting;
  await expect(buying).rejects.toMatchObject({ code: "NOT_FOUND", message: "ไม่พบไอเทม" });
  await assertLedgerConsistent(db);
});
