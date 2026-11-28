import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { truncateAll } from "@/db/reset";
import { activities, checkIns, teams, users } from "@/db/schema";

beforeEach(() => truncateAll(db));

async function team() {
  const [t] = await db
    .insert(teams)
    .values({
      name: "มกุล 0",
      displayOrder: 0,
      color: "#e11d48",
      imagePath: "/images/teams/cluster0.png",
    })
    .returning();
  return t;
}
// drizzle wraps driver errors in DrizzleQueryError; the Postgres message is on `cause`.
const pgError = (message: RegExp) => ({
  cause: { message: expect.stringMatching(message) },
});
const base = { name: "ทดสอบ", passwordHash: "x" };

test("mentor without team violates users_role_team", async () => {
  await expect(
    db.insert(users).values({ ...base, username: "m1", role: "mentor" }),
  ).rejects.toMatchObject(pgError(/users_role_team/));
});
test("product_owner with team violates users_role_team", async () => {
  const t = await team();
  await expect(
    db
      .insert(users)
      .values({ ...base, username: "po1", role: "product_owner", teamId: t.id }),
  ).rejects.toMatchObject(pgError(/users_role_team/));
});
test("player may have no team", async () => {
  await expect(
    db.insert(users).values({ ...base, username: "p1", role: "player" }),
  ).resolves.toBeDefined();
});
test("username is unique", async () => {
  await db.insert(users).values({ ...base, username: "dup", role: "player" });
  await expect(
    db.insert(users).values({ ...base, username: "dup", role: "player" }),
  ).rejects.toThrow();
});
test("team point_balance cannot be negative", async () => {
  await expect(
    db.insert(teams).values({
      name: "x",
      displayOrder: 1,
      color: "#000",
      imagePath: "/x.png",
      pointBalance: "-1",
    }),
  ).rejects.toMatchObject(pgError(/check/i));
});
test("thai text round-trips", async () => {
  const [u] = await db
    .insert(users)
    .values({ ...base, name: "สมหญิง ใจดี", username: "th", role: "player" })
    .returning();
  expect(u.name).toBe("สมหญิง ใจดี");
});

async function activity(over: Partial<typeof activities.$inferInsert> = {}) {
  const [a] = await db
    .insert(activities)
    .values({
      name: "กิจกรรม",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "09:00:00",
      endTime: "11:00:00",
      ...over,
    })
    .returning();
  return a;
}
test("activity end_date before start_date violates activities_range", async () => {
  await expect(
    activity({ startDate: "2026-11-30", endDate: "2026-11-27" }),
  ).rejects.toMatchObject(pgError(/activities_range/));
});
test("activity end_time not after start_time violates activities_range", async () => {
  await expect(
    activity({ startTime: "11:00:00", endTime: "11:00:00" }),
  ).rejects.toMatchObject(pgError(/activities_range/));
});
test("only one active check-in per activity/user/day, cancelled ones don't count", async () => {
  const t = await team();
  const [u] = await db
    .insert(users)
    .values({ ...base, username: "cp", role: "player", teamId: t.id })
    .returning();
  const a = await activity();
  const row = {
    activityId: a.id,
    userId: u.id,
    checkinDate: "2026-11-28",
    checkedInAt: new Date(),
    checkedInBy: u.id,
  };
  const [first] = await db.insert(checkIns).values(row).returning();
  await expect(db.insert(checkIns).values(row)).rejects.toMatchObject(
    pgError(/check_ins_one_active/),
  );
  await db
    .update(checkIns)
    .set({ cancelledAt: new Date(), cancelledBy: u.id })
    .where(eq(checkIns.id, first.id));
  await expect(db.insert(checkIns).values(row)).resolves.toBeDefined();
});
