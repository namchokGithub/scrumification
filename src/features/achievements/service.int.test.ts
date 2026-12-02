import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { backendPid, blockedByOrTimeout, gate } from "@/test/race";
import { toggleCheckIn } from "@/features/activities/checkin";
import { db } from "@/db/client";
import { achievements, activities, pointTransactions, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import type { Actor } from "@/lib/permissions";
import {
  createAchievement,
  deleteAchievement,
  listAchievements,
  updateAchievement,
} from "./service";

let admin: Actor, mentor: Actor, activityId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) =>
    (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const sm = await u("demo-scrummaster"),
    m = await u("demo-mentor");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor = { id: m.id, role: "mentor", teamId: m.teamId };
  activityId = (await db.query.activities.findFirst({ where: eq(activities.name, "Daily Scrum") }))!.id;
});
const input = () => ({ name: "ใหม่", detail: "", points: 30, kind: "activity", activityId });

test("non-admin is forbidden everywhere", async () => {
  const { id } = await createAchievement(admin, input());
  await expect(listAchievements(mentor)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(createAchievement(mentor, input())).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(updateAchievement(mentor, id, input())).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteAchievement(mentor, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("create, list with activity name, update points", async () => {
  const { id } = await createAchievement(admin, input());
  await updateAchievement(admin, id, { ...input(), points: 40 });
  expect((await listAchievements(admin)).find((a) => a.id === id)).toMatchObject({
    points: 40,
    kind: "activity",
    activityName: "Daily Scrum",
  });
});

test("list puts activity achievements first", async () => {
  const kinds = (await listAchievements(admin)).map((a) => a.kind);
  expect(kinds).toEqual(["activity", "activity", "activity", "special", "special"]);
});

test("unknown activity is rejected", async () => {
  await expect(createAchievement(admin, { ...input(), activityId: 999999 })).rejects.toMatchObject({
    code: "VALIDATION",
    message: "ไม่พบกิจกรรมที่เลือก",
  });
});

test("achievement with ledger history cannot change kind or activity, nor be deleted", async () => {
  const used = (await db.query.achievements.findFirst({ where: eq(achievements.name, "ลงทะเบียนครบ") }))!;
  const keep = { name: used.name, detail: "", points: used.points, kind: "activity", activityId: used.activityId };
  await expect(updateAchievement(admin, used.id, { ...keep, kind: "special", activityId: "" })).rejects.toMatchObject({
    code: "CONFLICT",
    message: "เปลี่ยนประเภทหรือกิจกรรมของ achievement ที่มีประวัติแต้มแล้วไม่ได้",
  });
  await expect(updateAchievement(admin, used.id, { ...keep, activityId })).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(updateAchievement(admin, used.id, { ...keep, points: 999 })).resolves.toBeUndefined();
  await expect(deleteAchievement(admin, used.id)).rejects.toMatchObject({
    code: "CONFLICT",
    message: "achievement นี้มีประวัติแต้มแล้ว ลบไม่ได้",
  });
});

test("special achievement awarded but unchanged kind can still be renamed", async () => {
  const awarded = (await db.query.achievements.findFirst({ where: eq(achievements.name, "ทีมนำเสนอยอดเยี่ยม") }))!;
  await expect(
    updateAchievement(admin, awarded.id, { name: "นำเสนอเด่น", detail: "", points: 200, kind: "special", activityId: "" }),
  ).resolves.toBeUndefined();
});

test("unused achievement can be deleted; unknown id is NOT_FOUND", async () => {
  const { id } = await createAchievement(admin, input());
  await deleteAchievement(admin, id);
  await expect(deleteAchievement(admin, id)).rejects.toMatchObject({ code: "NOT_FOUND", message: "ไม่พบ achievement" });
  await expect(updateAchievement(admin, id, input())).rejects.toMatchObject({ code: "NOT_FOUND" });
});

test("list tells which achievements already have point history", async () => {
  const { id } = await createAchievement(admin, input());
  const list = await listAchievements(admin);
  expect(list.find((a) => a.name === "ลงทะเบียนครบ")).toMatchObject({ hasHistory: true });
  expect(list.find((a) => a.name === "ทีมนำเสนอยอดเยี่ยม")).toMatchObject({ hasHistory: true });
  expect(list.find((a) => a.id === id)).toMatchObject({ hasHistory: false });
});

test("D1: relinking waits for an in-flight check-in, then refuses because points now exist", async () => {
  const [ach] = await db.insert(achievements).values({ name: "แข่ง", points: 10, kind: "activity", activityId }).returning();
  const daily = (await db.query.activities.findFirst({ where: eq(activities.id, activityId) }))!;
  const p = (await db.query.users.findFirst({ where: eq(users.username, "p0-1") }))!;
  const wrote = gate(), commit = gate();
  let pid = 0;
  const checking = db.transaction(async (tx) => {
    await toggleCheckIn(admin, { activityId, userId: p.id, date: daily.startDate, intent: "check_in" }, { db: tx });
    pid = await backendPid(tx);
    wrote.open();
    await commit.wait;
  });
  await wrote.wait;
  const relinking = updateAchievement(admin, ach.id, { name: "แข่ง", detail: "", points: 10, kind: "special", activityId: "" });
  relinking.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  commit.open();
  await checking;
  await expect(relinking).rejects.toMatchObject({ code: "CONFLICT" });
});

test("D1: a check-in waits for an in-flight relink and skips the unlinked achievement", async () => {
  const [ach] = await db.insert(achievements).values({ name: "แข่ง", points: 10, kind: "activity", activityId }).returning();
  const daily = (await db.query.activities.findFirst({ where: eq(activities.id, activityId) }))!;
  const p = (await db.query.users.findFirst({ where: eq(users.username, "p0-1") }))!;
  const locked = gate(), commit = gate();
  let pid = 0;
  const relinking = db.transaction(async (tx) => {
    await tx.select().from(achievements).where(eq(achievements.id, ach.id)).for("update");
    await tx.update(achievements).set({ kind: "special", activityId: null }).where(eq(achievements.id, ach.id));
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  const checking = toggleCheckIn(admin, { activityId, userId: p.id, date: daily.startDate, intent: "check_in" });
  await blockedByOrTimeout(pid);
  commit.open();
  await relinking;
  await checking;
  expect(await db.$count(pointTransactions, eq(pointTransactions.achievementId, ach.id))).toBe(0);
});

test("D-m1: relinking to an activity that is being deleted waits, then says the activity is gone", async () => {
  const { id } = await createAchievement(admin, input());
  const [doomed] = await db
    .insert(activities)
    .values({ name: "กำลังถูกลบ", startDate: "2026-11-27", endDate: "2026-11-30", startTime: "09:00:00", endTime: "11:00:00" })
    .returning();
  const locked = gate(), commit = gate();
  let pid = 0;
  const deleting = db.transaction(async (tx) => {
    await tx.delete(activities).where(eq(activities.id, doomed.id));
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  const relinking = updateAchievement(admin, id, { ...input(), activityId: doomed.id });
  relinking.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  commit.open();
  await deleting;
  await expect(relinking).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบกิจกรรมที่เลือก" });
});

test("D-m1: a missing activity is reported before the point-history conflict", async () => {
  const used = (await db.query.achievements.findFirst({ where: eq(achievements.name, "ลงทะเบียนครบ") }))!;
  await expect(
    updateAchievement(admin, used.id, { name: used.name, detail: "", points: used.points, kind: "activity", activityId: 999999 }),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบกิจกรรมที่เลือก" });
});

test("D-m1: creating for an activity deleted meanwhile says the activity is gone, not a raw FK error", async () => {
  const [doomed] = await db
    .insert(activities)
    .values({ name: "กำลังถูกลบ", startDate: "2026-11-27", endDate: "2026-11-30", startTime: "09:00:00", endTime: "11:00:00" })
    .returning();
  const locked = gate(), commit = gate();
  let pid = 0;
  const deleting = db.transaction(async (tx) => {
    await tx.delete(activities).where(eq(activities.id, doomed.id));
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  const creating = createAchievement(admin, { ...input(), activityId: doomed.id });
  creating.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  commit.open();
  await deleting;
  await expect(creating).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบกิจกรรมที่เลือก" });
});
