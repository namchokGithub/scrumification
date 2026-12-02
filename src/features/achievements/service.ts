import { asc, eq, sql } from "drizzle-orm";
import { db, type Db, type Tx } from "@/db/client";
import { achievements, activities, pointTransactions, specialAwards } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { pgCode } from "@/lib/pg-error";
import { assertAdmin, type Actor } from "@/lib/permissions";
import { achievementInputSchema } from "./schema";

export type AchievementRow = {
  id: number;
  name: string;
  detail: string | null;
  points: number;
  kind: "activity" | "special";
  activityId: number | null;
  activityName: string | null;
  /** Has ledger rows or special awards: kind/activity are frozen and it can't be deleted. */
  hasHistory: boolean;
};

async function loadAchievement(id: number) {
  const row = await db.query.achievements.findFirst({ where: eq(achievements.id, id) });
  if (!row) throw new DomainError("NOT_FOUND", "ไม่พบ achievement");
  return row;
}

async function assertActivityExists(activityId: number | null) {
  if (activityId === null) return;
  const row = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
  if (!row) throw new DomainError("VALIDATION", "ไม่พบกิจกรรมที่เลือก");
}

async function hasPointHistory(exec: Db | Tx, id: number): Promise<boolean> {
  const ledger = await exec.$count(pointTransactions, eq(pointTransactions.achievementId, id));
  const awards = await exec.$count(specialAwards, eq(specialAwards.achievementId, id));
  return ledger + awards > 0;
}

export async function listAchievements(actor: Actor): Promise<AchievementRow[]> {
  assertAdmin(actor);
  return db
    .select({
      id: achievements.id,
      name: achievements.name,
      detail: achievements.detail,
      points: achievements.points,
      kind: achievements.kind,
      activityId: achievements.activityId,
      activityName: activities.name,
      hasHistory: sql<boolean>`(
        EXISTS (SELECT 1 FROM point_transactions pt WHERE pt.achievement_id = ${sql.identifier("achievements")}.${sql.identifier("id")})
        OR EXISTS (SELECT 1 FROM special_awards sa WHERE sa.achievement_id = ${sql.identifier("achievements")}.${sql.identifier("id")})
      )`,
    })
    .from(achievements)
    .leftJoin(activities, eq(activities.id, achievements.activityId))
    .orderBy(sql`${achievements.kind} = 'special'`, sql`${activities.name} NULLS LAST`, asc(achievements.name));
}

export async function createAchievement(actor: Actor, input: unknown): Promise<{ id: number }> {
  assertAdmin(actor);
  const data = achievementInputSchema.parse(input);
  await assertActivityExists(data.activityId);
  try {
    const [row] = await db.insert(achievements).values(data).returning({ id: achievements.id });
    return { id: row.id };
  } catch (e) {
    // The activity was deleted between the check above and the insert.
    if (pgCode(e) === "23503") throw new DomainError("VALIDATION", "ไม่พบกิจกรรมที่เลือก");
    throw e;
  }
}

/** Points changes apply to future ledger rows only; kind/activity are frozen once points exist. */
export async function updateAchievement(actor: Actor, id: number, input: unknown): Promise<void> {
  assertAdmin(actor);
  const data = achievementInputSchema.parse(input);
  await loadAchievement(id);
  await assertActivityExists(data.activityId);
  await db.transaction(async (tx) => {
    // Activity before achievement (the app-wide lock order). FOR SHARE waits for an in-flight
    // delete of the activity and blocks new ones, so the FK below can't fail with a raw 23503.
    // Checked first, so a missing activity is still reported before the history conflict.
    if (data.activityId !== null) {
      const [activity] = await tx
        .select({ id: activities.id })
        .from(activities)
        .where(eq(activities.id, data.activityId))
        .for("share");
      if (!activity) throw new DomainError("VALIDATION", "ไม่พบกิจกรรมที่เลือก");
    }
    // Check-ins and special awards hold FOR SHARE on the achievement while posting points, so
    // this lock waits for them and the history check below sees their rows.
    const [current] = await tx.select().from(achievements).where(eq(achievements.id, id)).for("update");
    if (!current) throw new DomainError("NOT_FOUND", "ไม่พบ achievement");
    const relinked = data.kind !== current.kind || data.activityId !== current.activityId;
    if (relinked && (await hasPointHistory(tx, id))) {
      throw new DomainError(
        "CONFLICT",
        "เปลี่ยนประเภทหรือกิจกรรมของ achievement ที่มีประวัติแต้มแล้วไม่ได้",
      );
    }
    await tx
      .update(achievements)
      .set({ ...data, updatedAt: sql`now()` })
      .where(eq(achievements.id, id));
  });
}

export async function deleteAchievement(actor: Actor, id: number): Promise<void> {
  assertAdmin(actor);
  await loadAchievement(id);
  try {
    await db.delete(achievements).where(eq(achievements.id, id));
  } catch (e) {
    if (pgCode(e) === "23503") {
      throw new DomainError("CONFLICT", "achievement นี้มีประวัติแต้มแล้ว ลบไม่ได้");
    }
    throw e;
  }
}
