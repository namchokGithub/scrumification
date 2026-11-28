import { and, eq, isNull } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { ZodError } from "zod";
import { db } from "@/db/client";
import { activities, checkIns, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import type { Actor } from "@/lib/permissions";
import { toggleCheckIn } from "./checkin";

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
