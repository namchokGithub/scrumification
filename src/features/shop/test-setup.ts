import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { achievements, shopItems, teams, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { awardSpecial } from "@/features/special-awards/service";
import type { Actor } from "@/lib/permissions";

/** Test fixture: demo seed + own shop items + 100 points for teams 8 and 9. */
export async function shopFixture() {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const actor = (x: Awaited<ReturnType<typeof u>>): Actor => ({ id: x.id, role: x.role, teamId: x.teamId });
  const team = async (order: number) => (await db.query.teams.findFirst({ where: eq(teams.displayOrder, order) }))!.id;
  const admin = actor(await u("demo-scrummaster"));
  const [gift] = await db.insert(achievements).values({ name: "ทุนทดสอบ", points: 100, kind: "special" }).returning();
  const team8 = await team(8);
  const team9 = await team(9);
  await awardSpecial(admin, { teamId: team8, achievementId: gift.id });
  await awardSpecial(admin, { teamId: team9, achievementId: gift.id });
  const item = async (values: Partial<typeof shopItems.$inferInsert> & { type: "common" | "daily" | "special" }) =>
    (await db.insert(shopItems).values({ name: `ทดสอบ ${values.type}`, price: 10, imagePath: "/i.png", ...values }).returning())[0].id;
  return {
    admin,
    mentor9: actor(await u("mentor9")),
    mentor0: actor(await u("mentor0")),
    po: actor(await u("demo-po")),
    player9: actor(await u("p9-1")),
    team8,
    team9,
    common: await item({ type: "common", price: 10 }),
    daily: await item({ type: "daily", price: 5, dailyLimit: 2, saleStartTime: "12:00:00", saleEndTime: "13:00:00" }),
    special: await item({ type: "special", price: 20, stock: 1 }),
  };
}

export const at = (bkk: string) => new Date(`${bkk}+07:00`);

export const balanceOf = async (teamId: number) =>
  (await db.query.teams.findFirst({ where: eq(teams.id, teamId) }))!.pointBalance;
