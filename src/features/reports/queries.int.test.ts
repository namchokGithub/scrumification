import { eq, isNull } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { ZodError } from "zod";
import { db } from "@/db/client";
import { activities, checkIns, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { toggleCheckIn } from "@/features/activities/checkin";
import { listTeams } from "@/features/teams/queries";
import type { Actor } from "@/lib/permissions";
import { achievementReport, activityReport } from "./queries";

// Seed "now" = 2026-11-30 10:00 Bangkok → history check-ins dated 2026-11-29.
let admin: Actor, po: Actor, mentor: Actor, player: Actor;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" }, { now: new Date("2026-11-30T03:00:00Z") });
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const a = (x: Awaited<ReturnType<typeof u>>): Actor => ({ id: x.id, role: x.role, teamId: x.teamId });
  admin = a(await u("demo-scrummaster"));
  po = a(await u("demo-po"));
  mentor = a(await u("demo-mentor"));
  player = a(await u("demo-player"));
});
const range = { from: "2026-11-29", to: "2026-11-30" };

test("only admins and product owners can read reports", async () => {
  for (const actor of [mentor, player]) {
    await expect(activityReport(actor, range)).rejects.toMatchObject({ code: "FORBIDDEN", message: "คุณไม่มีสิทธิ์ดูรายงาน" });
    await expect(achievementReport(actor)).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
  expect((await activityReport(po, range)).rows).toHaveLength(15);
  expect((await activityReport(admin, range)).rows).toHaveLength(15);
});

test("activity report includes cancelled check-ins and filters by team", async () => {
  const [one] = await db
    .select({ id: checkIns.id })
    .from(checkIns)
    .where(isNull(checkIns.cancelledAt))
    .limit(1);
  await db.update(checkIns).set({ cancelledAt: new Date(), cancelledBy: admin.id }).where(eq(checkIns.id, one.id));
  const { rows } = await activityReport(admin, range);
  expect(rows).toHaveLength(15);
  expect(rows.find((r) => r.checkInId === one.id)).toMatchObject({ cancelled: true });
  expect(rows[0]).toMatchObject({ checkinDate: "2026-11-29", activityName: "ลงทะเบียนเข้าค่าย", checkedInByName: "ScrumMaster ตัวอย่าง" });
  const t0 = (await listTeams())[0];
  const { rows: team0 } = await activityReport(admin, { ...range, teamId: t0.id });
  expect(team0).toHaveLength(3);
  expect(team0.every((r) => r.teamName === "มกุล 0")).toBe(true);
  expect((await activityReport(admin, { from: "2026-11-30", to: "2026-11-30" })).rows).toHaveLength(0);
});

test("activity report validates the date range", async () => {
  await expect(activityReport(admin, { from: "2026-11-30", to: "2026-11-29" })).rejects.toBeInstanceOf(ZodError);
  await expect(activityReport(admin, { from: "2026-01-01", to: "2026-03-05" })).rejects.toBeInstanceOf(ZodError);
  await expect(activityReport(admin, { from: "2026-02-30", to: "2026-03-01" })).rejects.toBeInstanceOf(ZodError);
});

test("achievement report: every team × achievement with counts and earned points", async () => {
  const all = await achievementReport(admin);
  expect(all).toHaveLength(50);
  const t0 = (await listTeams())[0];
  const team0 = await achievementReport(po, t0.id);
  expect(team0).toHaveLength(5);
  expect(team0.find((r) => r.achievementName === "ลงทะเบียนครบ")).toMatchObject({ teamName: "มกุล 0", count: 3, earned: "60.0000" });
});

test("activity report tells when rows were cut off", async () => {
  const full = await activityReport(admin, range);
  expect(full).toMatchObject({ truncated: false });
  const cut = await activityReport(admin, range, { limit: 10 });
  expect(cut.rows).toHaveLength(10);
  expect(cut.truncated).toBe(true);
});

test("out-of-range team ids are rejected, not sent to Postgres", async () => {
  await expect(activityReport(admin, { ...range, teamId: 99999999999 })).rejects.toBeInstanceOf(ZodError);
  await expect(achievementReport(admin, 99999999999)).rejects.toBeInstanceOf(ZodError);
});

test("check-in report shows and filters by the team at check-in time", async () => {
  const [t0, t5] = [(await listTeams())[0], (await listTeams())[5]];
  const p01 = (await db.query.users.findFirst({ where: eq(users.username, "p0-1") }))!;
  await db.update(users).set({ teamId: t5.id }).where(eq(users.id, p01.id));
  const { rows } = await activityReport(admin, { ...range, teamId: t0.id });
  expect(rows).toHaveLength(3);
  expect(rows.find((r) => r.playerName === p01.name)).toMatchObject({ teamName: "มกุล 0" });
  expect((await activityReport(admin, { ...range, teamId: t5.id })).rows).toHaveLength(0);
});

test("B-m6: a check-in that earned no points falls back to the player's current team", async () => {
  const [act] = await db
    .insert(activities)
    .values({ name: "ไม่มีแต้ม", startDate: "2026-11-29", endDate: "2026-11-29", startTime: "00:00:00", endTime: "23:59:59" })
    .returning();
  const p = (await db.query.users.findFirst({ where: eq(users.username, "p3-1") }))!;
  await toggleCheckIn(admin, { activityId: act.id, userId: p.id, date: "2026-11-29", intent: "check_in" });
  const [t3, t4] = [(await listTeams())[3], (await listTeams())[4]];
  const row = () => activityReport(admin, range).then((r) => r.rows.find((x) => x.activityName === "ไม่มีแต้ม"));
  expect(await row()).toMatchObject({ teamName: t3.name });
  expect((await activityReport(admin, { ...range, teamId: t3.id })).rows.some((x) => x.activityName === "ไม่มีแต้ม")).toBe(true);
  // No ledger row records the team, so after a move the report follows the player.
  await db.update(users).set({ teamId: t4.id }).where(eq(users.id, p.id));
  expect(await row()).toMatchObject({ teamName: t4.name });
});
