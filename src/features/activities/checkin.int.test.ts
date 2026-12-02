import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";
import { ZodError } from "zod";
import { db } from "@/db/client";
import {
  achievements,
  activities,
  checkIns,
  pointTransactions,
  teams,
  users,
} from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { assertLedgerConsistent } from "@/features/points/invariant";
import type { Actor } from "@/lib/permissions";
import { backendPid, blockedByOrTimeout, gate } from "@/test/race";
import { setUserActive } from "@/features/users/service";
import { checkInMany, toggleCheckIn } from "./checkin";

// 10:00 Bangkok = 03:00 UTC
const at = (bkk: string) => new Date(`${bkk}+07:00`);
let admin: Actor, mentor0: Actor, mentor1: Actor, po: Actor, playerActor: Actor;
let p01: number, p02: number, mentorUserId: number, actId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (username: string) =>
    (await db.query.users.findFirst({ where: eq(users.username, username) }))!;
  const sm = await u("demo-scrummaster"),
    m0 = await u("mentor0"),
    m1 = await u("mentor1"),
    dpo = await u("demo-po"),
    pl = await u("p0-1");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor0 = { id: m0.id, role: "mentor", teamId: m0.teamId };
  mentor1 = { id: m1.id, role: "mentor", teamId: m1.teamId };
  po = { id: dpo.id, role: "product_owner", teamId: null };
  playerActor = { id: pl.id, role: "player", teamId: pl.teamId };
  p01 = pl.id;
  p02 = (await u("p0-2")).id;
  mentorUserId = m0.id;
  const [a] = await db
    .insert(activities)
    .values({
      name: "ทดสอบ",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "09:00:00",
      endTime: "11:00:00",
    })
    .returning();
  actId = a.id;
  await db.insert(achievements).values([
    { name: "ทดสอบ 100", points: 100, kind: "activity", activityId: actId },
    { name: "ทดสอบ 30", points: 30, kind: "activity", activityId: actId },
  ]);
});
const active = () =>
  db.$count(
    checkIns,
    and(eq(checkIns.activityId, actId), isNull(checkIns.cancelledAt)),
  );

test("mentor toggles own player: check in, cancel, check in again", async () => {
  const now = at("2026-11-28T10:00:00");
  expect(
    await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now }),
  ).toEqual({ status: "checked_in", checkinDate: "2026-11-28" });
  expect(
    (await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now }))
      .status,
  ).toBe("cancelled");
  expect(
    (await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now }))
      .status,
  ).toBe("checked_in");
  expect(await db.$count(checkIns, eq(checkIns.activityId, actId))).toBe(2);
  expect(await active()).toBe(1);
});
test("boundaries of the time window are inclusive", async () => {
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01, intent: "check_in" },
      { now: at("2026-11-28T09:00:00") },
    ),
  ).resolves.toBeDefined();
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p02, intent: "check_in" },
      { now: at("2026-11-28T11:00:00") },
    ),
  ).resolves.toBeDefined();
});
test("mentor of another team, player and product_owner are forbidden", async () => {
  const now = at("2026-11-28T10:00:00");
  for (const actor of [mentor1, playerActor, po]) {
    await expect(
      toggleCheckIn(actor, { activityId: actId, userId: p01, intent: "check_in" }, { now }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});
test("mentor outside the time window is rejected, admin is not", async () => {
  const now = at("2026-11-28T12:00:00");
  await expect(
    toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now }),
  ).rejects.toMatchObject({
    code: "VALIDATION",
    message: "หมดเวลาเช็กอินแล้ว (09:00–11:00)",
  });
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p01, intent: "check_in" }, { now }),
  ).resolves.toMatchObject({ status: "checked_in" });
});
test("mentor before the window or just after it gets the matching message", async () => {
  await expect(
    toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now: at("2026-11-28T08:59:59") }),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "ยังไม่ถึงเวลาเช็กอิน (09:00–11:00)" });
  await expect(
    toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now: at("2026-11-28T11:00:01") }),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "หมดเวลาเช็กอินแล้ว (09:00–11:00)" });
});
test("today uses Bangkok date: 2026-11-30 23:30 UTC is already 2026-12-01 in Bangkok", async () => {
  const now = new Date("2026-11-30T23:30:00Z"); // 06:30 on 12-01 in Bangkok
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p01, intent: "check_in" }, { now }),
  ).rejects.toMatchObject({
    code: "VALIDATION",
    message: "วันที่เลือกไม่อยู่ในช่วงวันที่ของกิจกรรม",
  });
});
test("mentor outside the date range is rejected", async () => {
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01, intent: "check_in" },
      { now: at("2026-12-01T10:00:00") },
    ),
  ).rejects.toMatchObject({
    code: "VALIDATION",
    message: "วันนี้ไม่อยู่ในช่วงวันที่ของกิจกรรม",
  });
});
test("mentor cannot pick a date, even today's is the only one allowed", async () => {
  const now = at("2026-11-28T10:00:00");
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01, date: "2026-11-27", intent: "check_in" },
      { now },
    ),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01, date: "2026-11-28", intent: "check_in" },
      { now },
    ),
  ).resolves.toMatchObject({ status: "checked_in" });
});
test("admin backdates within range and stores real click time", async () => {
  const now = at("2026-11-29T15:00:00");
  expect(
    await toggleCheckIn(
      admin,
      { activityId: actId, userId: p01, date: "2026-11-27", intent: "check_in" },
      { now },
    ),
  ).toEqual({ status: "checked_in", checkinDate: "2026-11-27" });
  const [row] = await db
    .select()
    .from(checkIns)
    .where(eq(checkIns.activityId, actId));
  expect(row.checkinDate).toBe("2026-11-27");
  expect(row.checkedInAt.toISOString()).toBe(now.toISOString());
  await expect(
    toggleCheckIn(
      admin,
      { activityId: actId, userId: p01, date: "2026-11-26", intent: "check_in" },
      { now },
    ),
  ).rejects.toMatchObject({ code: "VALIDATION" });
});
test("inactive activity is rejected even for admin", async () => {
  await db
    .update(activities)
    .set({ isActive: false })
    .where(eq(activities.id, actId));
  await expect(
    toggleCheckIn(
      admin,
      { activityId: actId, userId: p01, intent: "check_in" },
      { now: at("2026-11-28T10:00:00") },
    ),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "กิจกรรมนี้ปิดอยู่" });
});
test("only active players can be checked in", async () => {
  const now = at("2026-11-28T10:00:00");
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: mentorUserId, intent: "check_in" }, { now }),
  ).rejects.toMatchObject({
    code: "VALIDATION",
    message: "ผู้ใช้นี้เช็กอินไม่ได้",
  });
  await db.update(users).set({ isActive: false }).where(eq(users.id, p02));
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p02, intent: "check_in" }, { now }),
  ).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: 999999, intent: "check_in" }, { now }),
  ).rejects.toMatchObject({ code: "NOT_FOUND" });
});
test("concurrent check_in intents: both succeed, exactly one active row", async () => {
  const now = at("2026-11-28T10:00:00");
  const results = await Promise.allSettled([
    toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now }),
    toggleCheckIn(admin, { activityId: actId, userId: p01, intent: "check_in" }, { now }),
  ]);
  expect(results.every((r) => r.status === "fulfilled")).toBe(true);
  for (const r of results) {
    expect((r as PromiseFulfilledResult<{ status: string }>).value.status).toBe("checked_in");
  }
  expect(await active()).toBe(1);
});
test("cancel intent with nothing active is a no-op", async () => {
  const now = at("2026-11-28T10:00:00");
  expect(
    await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now }),
  ).toEqual({ status: "cancelled", checkinDate: "2026-11-28" });
  expect(await db.$count(checkIns, eq(checkIns.activityId, actId))).toBe(0);
});
test("player without a team and the product owner user are not valid targets", async () => {
  const now = at("2026-11-28T10:00:00");
  await db.update(users).set({ teamId: null }).where(eq(users.id, p02));
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p02, intent: "check_in" }, { now }),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "ผู้ใช้นี้เช็กอินไม่ได้" });
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: po.id, intent: "check_in" }, { now }),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "ผู้ใช้นี้เช็กอินไม่ได้" });
});
test("invalid input is a ZodError", async () => {
  await expect(
    toggleCheckIn(
      admin,
      { activityId: "x", userId: p01, intent: "check_in" },
      { now: at("2026-11-28T10:00:00") },
    ),
  ).rejects.toBeInstanceOf(ZodError);
});
test("invalid calendar date is a ZodError, not a pg error", async () => {
  await expect(
    toggleCheckIn(
      admin,
      { activityId: actId, userId: p01, date: "2026-02-30", intent: "check_in" },
      { now: at("2026-11-28T10:00:00") },
    ),
  ).rejects.toBeInstanceOf(ZodError);
});
// Pre-checks read through `db`; the wrapper mutates the user right before the in-tx lock/re-check.
const mutateBeforeLock = (set: Partial<typeof users.$inferInsert>, userId: number) =>
  ({
    query: db.query,
    select: db.select.bind(db),
    transaction: (fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<unknown>) =>
      db.transaction(async (tx) => {
        await tx.update(users).set(set).where(eq(users.id, userId));
        return fn(tx);
      }),
  }) as unknown as typeof db;
test("player deactivated after the pre-check is rejected under the lock", async () => {
  await expect(
    toggleCheckIn(
      admin,
      { activityId: actId, userId: p01, intent: "check_in" },
      { now: at("2026-11-28T10:00:00"), db: mutateBeforeLock({ isActive: false }, p01) },
    ),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "ผู้ใช้นี้เช็กอินไม่ได้" });
  expect(await active()).toBe(0);
});
test("player moved to another team after the pre-check is rejected under the lock", async () => {
  const m1 = (await db.query.users.findFirst({ where: eq(users.id, mentor1.id) }))!;
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01, intent: "check_in" },
      { now: at("2026-11-28T10:00:00"), db: mutateBeforeLock({ teamId: m1.teamId }, p01) },
    ),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(await active()).toBe(0);
});

const t0Balance = async () =>
  (await db.query.teams.findFirst({ where: eq(teams.id, mentor0.teamId!) }))!.pointBalance;

test("check-in posts one ledger row per achievement split by team size; cancel reverses it", async () => {
  const before = await t0Balance();
  const now = at("2026-11-28T10:00:00");
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now });
  const rows = await db
    .select()
    .from(pointTransactions)
    .where(eq(pointTransactions.kind, "checkin"))
    .orderBy(desc(pointTransactions.id))
    .limit(2);
  expect(rows.map((r) => r.amount).sort()).toEqual(["20.0000", "6.0000"]);
  expect(Number(await t0Balance()) - Number(before)).toBeCloseTo(26, 4);
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now });
  expect(await t0Balance()).toBe(before);
  await assertLedgerConsistent(db);
});

test("cancel is refused when the team has spent the points, and nothing changes", async () => {
  const now = at("2026-11-28T10:00:00");
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now });
  // Simulate the team having spent its points (purchases arrive in slice 4).
  await db.update(teams).set({ pointBalance: "5" }).where(eq(teams.id, mentor0.teamId!));
  await expect(
    toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now }),
  ).rejects.toMatchObject({ code: "CONFLICT", message: "ทีมใช้แต้มไปแล้ว ยกเลิกไม่ได้" });
  expect(await active()).toBe(1);
  expect(await t0Balance()).toBe("5.0000");
  expect(await db.$count(pointTransactions, eq(pointTransactions.kind, "checkin_reversal"))).toBe(0);
});

test("team size and achievement points at check-in time are kept; cancel uses recorded values", async () => {
  const now = at("2026-11-28T10:00:00");
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now }); // size 5 → 20 + 6
  await db.update(users).set({ isActive: false }).where(eq(users.username, "p0-4")); // size 4
  await db.update(achievements).set({ points: 1000 }).where(eq(achievements.activityId, actId));
  await toggleCheckIn(mentor0, { activityId: actId, userId: p02, intent: "check_in" }, { now }); // 250 + 250
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now });
  const [reversal] = await db
    .select({ s: sql<string>`sum(amount)` })
    .from(pointTransactions)
    .where(eq(pointTransactions.kind, "checkin_reversal"));
  expect(reversal.s).toBe("-26.0000");
  const [second] = await db
    .select({ s: sql<string>`sum(amount)` })
    .from(pointTransactions)
    .innerJoin(checkIns, eq(checkIns.id, pointTransactions.checkInId))
    .where(
      and(
        eq(pointTransactions.kind, "checkin"),
        eq(checkIns.userId, p02),
        eq(checkIns.activityId, actId),
      ),
    );
  expect(second.s).toBe("500.0000");
  await assertLedgerConsistent(db);
});

test("parallel check-ins of different players in one team keep the balance consistent", async () => {
  const now = at("2026-11-28T10:00:00");
  await Promise.all(
    ["p0-1", "p0-2", "p0-3"].map(async (username) => {
      const id = (await db.query.users.findFirst({ where: eq(users.username, username) }))!.id;
      return toggleCheckIn(admin, { activityId: actId, userId: id, intent: "check_in" }, { now });
    }),
  );
  expect(await db.$count(pointTransactions, eq(pointTransactions.kind, "checkin"))).toBeGreaterThanOrEqual(6);
  await assertLedgerConsistent(db);
});

test("activity without achievements writes no ledger rows", async () => {
  const [plain] = await db
    .insert(activities)
    .values({
      name: "ไม่มีแต้ม",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "09:00:00",
      endTime: "11:00:00",
    })
    .returning();
  const before = await db.$count(pointTransactions);
  await toggleCheckIn(
    mentor0,
    { activityId: plain.id, userId: p01, intent: "check_in" },
    { now: at("2026-11-28T10:00:00") },
  );
  expect(await db.$count(pointTransactions)).toBe(before);
});

test("no-op intents write no ledger rows", async () => {
  const now = at("2026-11-28T10:00:00");
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now });
  const before = await db.$count(pointTransactions);
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now });
  await toggleCheckIn(mentor0, { activityId: actId, userId: p02, intent: "cancel" }, { now });
  expect(await db.$count(pointTransactions)).toBe(before);
});

test("cancelling after the player moved team reverses points on the original team", async () => {
  const now = at("2026-11-28T10:00:00");
  const t0 = mentor0.teamId!;
  const t1 = mentor1.teamId!;
  const balanceOf = async (id: number) =>
    (await db.query.teams.findFirst({ where: eq(teams.id, id) }))!.pointBalance;
  const [b0, b1] = [await balanceOf(t0), await balanceOf(t1)];
  await toggleCheckIn(admin, { activityId: actId, userId: p01, intent: "check_in" }, { now });
  await db.update(users).set({ teamId: t1 }).where(eq(users.id, p01));
  await toggleCheckIn(admin, { activityId: actId, userId: p01, intent: "cancel" }, { now });
  expect(await balanceOf(t0)).toBe(b0);
  expect(await balanceOf(t1)).toBe(b1);
  const reversals = await db
    .select({ teamId: pointTransactions.teamId })
    .from(pointTransactions)
    .where(eq(pointTransactions.kind, "checkin_reversal"));
  expect(reversals.map((r) => r.teamId)).toEqual([t0, t0]);
  await assertLedgerConsistent(db);
});

test("admin can cancel an existing check-in of a deactivated player; nothing else is allowed for them", async () => {
  const now = at("2026-11-28T10:00:00");
  const before = await t0Balance();
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now });
  await db.update(users).set({ isActive: false }).where(eq(users.id, p01));
  await expect(
    toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now }),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "ผู้ใช้นี้เช็กอินไม่ได้" });
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p01, intent: "check_in", date: "2026-11-29" }, { now }),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "ผู้ใช้นี้เช็กอินไม่ได้" });
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p01, intent: "cancel" }, { now }),
  ).resolves.toMatchObject({ status: "cancelled" });
  expect(await t0Balance()).toBe(before);
  await assertLedgerConsistent(db);
});

test("D-m3: a deactivation waits for an in-flight check-in, which keeps its points", async () => {
  const before = await t0Balance();
  const locked = gate(), commit = gate();
  let pid = 0;
  const checking = db.transaction(async (tx) => {
    await toggleCheckIn(admin, { activityId: actId, userId: p01, date: "2026-11-28", intent: "check_in" }, { db: tx });
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  let deactivated = false;
  const deactivating = setUserActive(admin, p01, false).then(() => (deactivated = true));
  await blockedByOrTimeout(pid);
  expect(deactivated).toBe(false); // held by the check-in's FOR SHARE on the player
  commit.open();
  await checking;
  await deactivating;
  expect((await db.query.users.findFirst({ where: eq(users.id, p01) }))!.isActive).toBe(false);
  expect(await active()).toBe(1);
  expect(Number(await t0Balance()) - Number(before)).toBeCloseTo(26, 4);
  await assertLedgerConsistent(db);
});

test("D2: a check-in waits for an in-flight deactivation and then refuses", async () => {
  const locked = gate(), commit = gate();
  let pid = 0;
  const deactivating = db.transaction(async (tx) => {
    await tx.update(users).set({ isActive: false }).where(eq(users.id, p01));
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  const checking = toggleCheckIn(admin, { activityId: actId, userId: p01, date: "2026-11-28", intent: "check_in" });
  checking.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  commit.open();
  await deactivating;
  await expect(checking).rejects.toMatchObject({ message: "ผู้ใช้นี้เช็กอินไม่ได้" });
  expect(await active()).toBe(0);
});

describe("checkInMany (F7: whole-team check-in)", () => {
  const now = at("2026-11-28T10:00:00");
  const idOf = async (username: string) =>
    (await db.query.users.findFirst({ where: eq(users.username, username) }))!.id;
  const team0 = () => mentor0.teamId!;

  test("checks in every listed player in one go, with the same split as one by one", async () => {
    const before = await t0Balance();
    const p03 = await idOf("p0-3");
    await expect(
      checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds: [p01, p02, p03] }, { now }),
    ).resolves.toEqual({ checkedIn: 3, skipped: 0, checkinDate: "2026-11-28" });
    expect(await active()).toBe(3);
    expect(Number(await t0Balance()) - Number(before)).toBeCloseTo(3 * 26, 4);
    await assertLedgerConsistent(db);
  });

  test("players already checked in are skipped, not doubled", async () => {
    await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now });
    await expect(
      checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds: [p01, p02] }, { now }),
    ).resolves.toMatchObject({ checkedIn: 1, skipped: 1 });
    expect(await active()).toBe(2);
    await assertLedgerConsistent(db);
  });

  test("mentor of another team, player and product_owner are forbidden", async () => {
    for (const actor of [mentor1, playerActor, po]) {
      await expect(
        checkInMany(actor, { activityId: actId, teamId: team0(), userIds: [p01] }, { now }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect(await active()).toBe(0);
  });

  test("a player outside the team or inactive fails the whole batch, nothing is written", async () => {
    const other = await idOf("p1-1");
    const ledgerRows = () => db.$count(pointTransactions, eq(pointTransactions.kind, "checkin"));
    const rowsBefore = await ledgerRows();
    await expect(
      checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds: [p01, other] }, { now }),
    ).rejects.toMatchObject({ code: "CONFLICT", message: "รายชื่อผู้เล่นเปลี่ยนไป กรุณาโหลดหน้าใหม่" });
    await db.update(users).set({ isActive: false }).where(eq(users.id, p02));
    await expect(
      checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds: [p01, p02] }, { now }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds: [p01, mentorUserId] }, { now }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await active()).toBe(0);
    expect(await ledgerRows()).toBe(rowsBefore);
  });

  test("time and date rules match single check-in: mentor outside the window is refused, admin may backdate", async () => {
    await expect(
      checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds: [p01] }, { now: at("2026-11-28T12:00:00") }),
    ).rejects.toMatchObject({ code: "VALIDATION", message: "หมดเวลาเช็กอินแล้ว (09:00–11:00)" });
    await expect(
      checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds: [p01], date: "2026-11-27" }, { now }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      checkInMany(admin, { activityId: actId, teamId: team0(), userIds: [p01], date: "2026-11-27" }, { now }),
    ).resolves.toMatchObject({ checkedIn: 1, checkinDate: "2026-11-27" });
  });

  test("invalid input is a ZodError: empty list, duplicates, too many", async () => {
    for (const userIds of [[], [p01, p01], Array.from({ length: 101 }, (_, i) => i + 1)]) {
      await expect(
        checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds }, { now }),
      ).rejects.toBeInstanceOf(ZodError);
    }
  });

  test("runs alongside single toggles of the same players without duplicates", async () => {
    const results = await Promise.allSettled([
      checkInMany(mentor0, { activityId: actId, teamId: team0(), userIds: [p01, p02] }, { now }),
      toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now }),
      toggleCheckIn(mentor0, { activityId: actId, userId: p02, intent: "check_in" }, { now }),
    ]);
    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect(await active()).toBe(2);
    await assertLedgerConsistent(db);
  });

  test("waits for an in-flight deactivation of a listed player, then refuses the batch", async () => {
    const locked = gate(), commit = gate();
    let pid = 0;
    const deactivating = db.transaction(async (tx) => {
      await tx.update(users).set({ isActive: false }).where(eq(users.id, p02));
      pid = await backendPid(tx);
      locked.open();
      await commit.wait;
    });
    await locked.wait;
    const checking = checkInMany(admin, { activityId: actId, teamId: team0(), userIds: [p01, p02], date: "2026-11-28" });
    checking.catch(() => {}); // handled by the expect below
    await blockedByOrTimeout(pid);
    commit.open();
    await deactivating;
    await expect(checking).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await active()).toBe(0);
  });
});
