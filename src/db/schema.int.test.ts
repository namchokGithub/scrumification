import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { truncateAll } from "@/db/reset";
import {
  achievements,
  activities,
  appSettings,
  individualAwards,
  checkIns,
  itemUseRequests,
  pointTransactions,
  purchases,
  shopItems,
  specialAwards,
  teams,
  userIndividualAwards,
  users,
  works,
} from "@/db/schema";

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

test("activity achievement requires activity_id and special must not have one", async () => {
  const a = await activity();
  await expect(
    db.insert(achievements).values({ name: "x", points: 10, kind: "activity" }),
  ).rejects.toMatchObject(pgError(/achievements_kind_activity/));
  await expect(
    db
      .insert(achievements)
      .values({ name: "x", points: 10, kind: "special", activityId: a.id }),
  ).rejects.toMatchObject(pgError(/achievements_kind_activity/));
  await expect(
    db.insert(achievements).values({ name: "x", points: 0, kind: "special" }),
  ).rejects.toMatchObject(pgError(/achievements_points_positive/));
});

test("ledger rows must reference what their kind needs and have the right sign", async () => {
  const t = await team();
  const [u] = await db
    .insert(users)
    .values({ ...base, username: "lp", role: "player", teamId: t.id })
    .returning();
  const [ach] = await db
    .insert(achievements)
    .values({ name: "s", points: 10, kind: "special" })
    .returning();
  const [award] = await db
    .insert(specialAwards)
    .values({ teamId: t.id, achievementId: ach.id, awardedBy: u.id, awardedAt: new Date() })
    .returning();
  const row = { teamId: t.id, achievementId: ach.id, specialAwardId: award.id, createdBy: u.id };
  await expect(
    db.insert(pointTransactions).values({ ...row, kind: "checkin", amount: "10" }),
  ).rejects.toMatchObject(pgError(/point_transactions_refs/));
  await expect(
    db.insert(pointTransactions).values({ ...row, kind: "special_award", amount: "-10" }),
  ).rejects.toMatchObject(pgError(/point_transactions_sign/));
  await expect(
    db.insert(pointTransactions).values({ ...row, kind: "special_award", amount: "10" }),
  ).resolves.toBeDefined();
});

test("shop item fields must match its type", async () => {
  const base = { name: "x", price: 10, imagePath: "/i.png" };
  await expect(db.insert(shopItems).values({ ...base, type: "special" })).rejects.toMatchObject(pgError(/shop_items_type_fields/));
  await expect(db.insert(shopItems).values({ ...base, type: "common", stock: 3 })).rejects.toMatchObject(pgError(/shop_items_type_fields/));
  await expect(
    db.insert(shopItems).values({ ...base, type: "daily", dailyLimit: 2, saleStartTime: "13:00:00", saleEndTime: "12:00:00" }),
  ).rejects.toMatchObject(pgError(/shop_items_type_fields/));
  await expect(db.insert(shopItems).values({ ...base, type: "special", stock: -1 })).rejects.toMatchObject(
    pgError(/shop_items_stock_nonneg|shop_items_type_fields/),
  );
  await expect(db.insert(shopItems).values({ ...base, price: 0, type: "common" })).rejects.toMatchObject(pgError(/shop_items_price_positive/));
  await expect(
    db.insert(shopItems).values({ ...base, type: "daily", dailyLimit: 2, saleStartTime: "12:00:00", saleEndTime: "13:00:00" }),
  ).resolves.toBeDefined();
});

test("purchase ledger rows need purchase_id and no other refs", async () => {
  const t = await team();
  const [u] = await db.insert(users).values({ ...base, username: "sp", role: "player", teamId: t.id }).returning();
  const [item] = await db.insert(shopItems).values({ name: "x", type: "common", price: 10, imagePath: "/i.png" }).returning();
  const [p] = await db
    .insert(purchases)
    .values({ teamId: t.id, shopItemId: item.id, quantity: 1, unitPrice: 10, boughtBy: u.id, boughtAt: new Date(), saleDate: "2026-11-29" })
    .returning();
  await expect(
    db.insert(pointTransactions).values({ teamId: t.id, kind: "purchase", amount: "-10", createdBy: u.id }),
  ).rejects.toMatchObject(pgError(/point_transactions_refs/));
  await expect(
    db.insert(pointTransactions).values({ teamId: t.id, kind: "purchase", amount: "-10", createdBy: u.id, purchaseId: p.id }),
  ).resolves.toBeDefined();
  await expect(
    db.insert(purchases).values({ teamId: t.id, shopItemId: item.id, quantity: 0, unitPrice: 10, boughtBy: u.id, boughtAt: new Date(), saleDate: "2026-11-29" }),
  ).rejects.toMatchObject(pgError(/purchases_quantity_positive/));
});

test("a decided request needs decided_by and decided_at", async () => {
  const t = await team();
  const [u] = await db.insert(users).values({ ...base, username: "rq", role: "player", teamId: t.id }).returning();
  const [item] = await db.insert(shopItems).values({ name: "x", type: "common", price: 10, imagePath: "/i.png" }).returning();
  await expect(
    db.insert(itemUseRequests).values({ teamId: t.id, shopItemId: item.id, requestedBy: u.id, requestedAt: new Date(), status: "approved" }),
  ).rejects.toMatchObject(pgError(/item_use_requests_decision/));
});

test("an individual award can be granted to a user once and can't be deleted while granted", async () => {
  const t = await team();
  const [u] = await db.insert(users).values({ ...base, username: "ia", role: "player", teamId: t.id }).returning();
  const [award] = await db.insert(individualAwards).values({ name: "ผู้นำ" }).returning();
  const grant = { userId: u.id, individualAwardId: award.id, awardedBy: u.id, awardedAt: new Date() };
  await db.insert(userIndividualAwards).values(grant);
  await expect(db.insert(userIndividualAwards).values(grant)).rejects.toMatchObject(pgError(/user_individual_awards_unique/));
  await expect(db.delete(individualAwards).where(eq(individualAwards.id, award.id))).rejects.toMatchObject(pgError(/foreign key/));
});

test("app_settings stores jsonb values", async () => {
  await db.insert(appSettings).values({ key: "leaderboard_visible", value: true });
  const row = await db.query.appSettings.findFirst({ where: eq(appSettings.key, "leaderboard_visible") });
  expect(row!.value).toBe(true);
});

test("work name must not be blank", async () => {
  await expect(db.insert(works).values({ name: "   " })).rejects.toMatchObject(pgError(/works_name_not_blank/));
});
