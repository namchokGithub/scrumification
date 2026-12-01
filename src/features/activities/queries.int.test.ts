import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import {
  achievements,
  activities,
  checkIns,
  pointTransactions,
  specialAwards,
  teams,
  users,
} from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { listTeams } from "@/features/teams/queries";
import { toggleCheckIn } from "./checkin";
import { listActivitiesOn, listCheckIns } from "./queries";

/** Removes seeded points, awards, achievements and check-ins (FK order) and zeroes balances. */
async function clearGameData() {
  await db.delete(pointTransactions);
  await db.delete(specialAwards);
  await db.delete(achievements);
  await db.delete(checkIns);
  await db.update(teams).set({ pointBalance: "0" });
}

beforeEach(() => resetDemo(db, { DEMO_RESET: "true" }));
test("listActivitiesOn returns active activities covering the date, ordered by start time", async () => {
  await clearGameData();
  await db.delete(activities);
  await db.insert(activities).values([
    {
      name: "บ่าย",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "13:00:00",
      endTime: "14:00:00",
    },
    {
      name: "เช้า",
      startDate: "2026-11-28",
      endDate: "2026-11-28",
      startTime: "08:00:00",
      endTime: "09:00:00",
    },
    {
      name: "ปิด",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "07:00:00",
      endTime: "08:00:00",
      isActive: false,
    },
    {
      name: "หมดแล้ว",
      startDate: "2026-11-20",
      endDate: "2026-11-27",
      startTime: "07:00:00",
      endTime: "08:00:00",
    },
  ]);
  expect((await listActivitiesOn("2026-11-28")).map((a) => a.name)).toEqual([
    "เช้า",
    "บ่าย",
  ]);
});
test("listCheckIns returns only active check-ins of that team and date", async () => {
  await clearGameData(); // seed history depends on the real date
  const t0 = (await listTeams())[0],
    t1 = (await listTeams())[1];
  const admin = (await db.query.users.findFirst({
    where: eq(users.username, "demo-scrummaster"),
  }))!;
  const actor = { id: admin.id, role: "scrum_master" as const, teamId: null };
  const [a] = await db
    .insert(activities)
    .values({
      name: "x",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "00:00:00",
      endTime: "23:59:59",
    })
    .returning();
  const p = async (u: string) =>
    (await db.query.users.findFirst({ where: eq(users.username, u) }))!.id;
  const now = new Date("2026-11-28T03:00:00Z");
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p0-1"), intent: "check_in" },
    { now },
  );
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p0-2"), intent: "check_in" },
    { now },
  );
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p0-2"), intent: "cancel" },
    { now },
  ); // cancelled
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p1-1"), intent: "check_in" },
    { now },
  );
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p0-3"), date: "2026-11-27", intent: "check_in" },
    { now },
  );
  const list = await listCheckIns(t0.id, "2026-11-28");
  expect(list.map((c) => c.userId)).toEqual([await p("p0-1")]);
  expect(list[0]).toMatchObject({
    activityId: a.id,
    checkedInByName: "ScrumMaster ตัวอย่าง",
    userActive: true,
  });
  expect(list[0].userName).toBeTruthy();
  expect(await listCheckIns(t1.id, "2026-11-28")).toHaveLength(1);
});
