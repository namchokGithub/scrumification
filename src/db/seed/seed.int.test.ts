import { and, eq, isNull, like } from "drizzle-orm";
import { expect, test } from "vitest";
import { db } from "@/db/client";
import { truncateAll } from "@/db/reset";
import { achievements, activities, checkIns, individualAwards, itemUseRequests, shopItems, specialAwards, teams, userIndividualAwards, users } from "@/db/schema";
import { getLeaderboardVisible } from "@/features/settings/service";
import { assertLedgerConsistent } from "@/features/points/invariant";
import { listActivitiesOn } from "@/features/activities/queries";
import { verifyCredentials } from "@/features/auth/service";
import { resetDemo } from "./index";

test("refuses without DEMO_RESET=true and touches nothing", async () => {
  await truncateAll(db);
  await db.insert(teams).values({ name: "keep", displayOrder: 99, color: "#000", imagePath: "/x.png" });
  await expect(resetDemo(db, {})).rejects.toThrow("Refusing to reset: set DEMO_RESET=true");
  await expect(resetDemo(db, { DEMO_RESET: "1" })).rejects.toThrow();
  expect(await db.$count(teams)).toBe(1);
});

test("seeds 10 teams, players, mentors and protected demo accounts", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  expect(await db.$count(teams)).toBe(10);
  expect(await db.$count(users, eq(users.role, "mentor"))).toBe(11); // 10 + demo-mentor
  const demo = await db.select().from(users).where(like(users.username, "demo-%"));
  expect(demo).toHaveLength(4);
  expect(demo.every((u) => u.isProtected)).toBe(true);
  expect(await db.$count(users, eq(users.isProtected, true))).toBe(4);
});

test("demo accounts can log in with demo1234", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  for (const username of ["demo-player", "demo-mentor", "demo-po", "demo-scrummaster"]) {
    expect(await verifyCredentials(username, "demo1234")).not.toBeNull();
  }
});

test("reset is repeatable", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  await resetDemo(db, { DEMO_RESET: "true" });
  expect(await db.$count(teams)).toBe(10);
});

test("seeds activities around today and yesterday's check-ins", async () => {
  const now = new Date("2026-11-28T03:00:00Z");
  await resetDemo(db, { DEMO_RESET: "true" }, { now });
  expect(await db.$count(activities)).toBe(4);
  const names = (await listActivitiesOn("2026-11-28")).map((a) => a.name);
  expect(names).toHaveLength(3);
  expect(names).toEqual(
    expect.arrayContaining([
      "ลงทะเบียนเข้าค่าย",
      "Daily Scrum",
      "กิจกรรมกลุ่มสัมพันธ์",
    ]),
  );
  expect(await listActivitiesOn("2026-12-06")).toHaveLength(3); // +8 days
  expect(await listActivitiesOn("2026-12-07")).toHaveLength(0); // +9 days
  expect(
    await db.$count(
      checkIns,
      and(eq(checkIns.checkinDate, "2026-11-27"), isNull(checkIns.cancelledAt)),
    ),
  ).toBe(15);
});

test("seeded balances follow the ledger", async () => {
  await resetDemo(db, { DEMO_RESET: "true" }, { now: new Date("2026-11-28T03:00:00Z") });
  const balances = (
    await db.select({ b: teams.pointBalance }).from(teams).orderBy(teams.displayOrder)
  ).map((r) => r.b);
  expect(balances).toEqual([
    "200.0000", "60.0000", "100.0001", "75.0000", "60.0000",
    "0.0000", "0.0000", "0.0000", "0.0000", "0.0000",
  ]);
  expect(await db.$count(achievements)).toBe(5);
  expect(await db.$count(specialAwards)).toBe(2);
  expect(await db.$count(shopItems)).toBe(6);
  expect(await db.$count(itemUseRequests, eq(itemUseRequests.status, "approved"))).toBe(1);
  expect(await db.$count(itemUseRequests, eq(itemUseRequests.status, "requested"))).toBe(2);
  expect((await db.query.shopItems.findFirst({ where: eq(shopItems.name, "คำใบ้พิเศษ") }))!.stock).toBe(4);
  await assertLedgerConsistent(db);
});

test("seeds an open leaderboard and individual awards", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  expect(await getLeaderboardVisible()).toBe(true);
  expect(await db.$count(individualAwards)).toBe(3);
  expect(await db.$count(userIndividualAwards)).toBe(4);
});
