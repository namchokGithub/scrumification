import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { achievements, activities, pointTransactions, specialAwards, teams } from "@/db/schema";

export type TeamAchievement = {
  achievementId: number;
  name: string;
  detail: string | null;
  kind: "activity" | "special";
  points: number;
  count: number;
  earned: string;
};

/** balance = spendable points; earned = everything except purchases (used for ranking). */
export async function getTeamPoints(teamId: number): Promise<{ balance: string; earned: string }> {
  const [row] = await db
    .select({
      balance: teams.pointBalance,
      earned: sql<string>`(
        SELECT COALESCE(SUM(${pointTransactions.amount}), 0)::numeric(12,4)::text
        FROM ${pointTransactions}
        WHERE ${pointTransactions.teamId} = ${teamId} AND ${pointTransactions.kind} <> 'purchase'
      )`,
    })
    .from(teams)
    .where(eq(teams.id, teamId));
  return row ?? { balance: "0.0000", earned: "0.0000" };
}

/** Every achievement with this team's progress: net counted check-ins / active awards, and points earned. */
// Fully qualified so it never resolves to a subquery's own `id` column.
const outerAchievementId = sql`${sql.identifier("achievements")}.${sql.identifier("id")}`;

export async function listTeamAchievements(teamId: number): Promise<TeamAchievement[]> {
  const pt = pointTransactions;
  return db
    .select({
      achievementId: achievements.id,
      name: achievements.name,
      detail: achievements.detail,
      kind: achievements.kind,
      points: achievements.points,
      count: sql<number>`CASE WHEN ${achievements.kind} = 'activity' THEN (
          SELECT COUNT(*) FILTER (WHERE ${pt.kind} = 'checkin') - COUNT(*) FILTER (WHERE ${pt.kind} = 'checkin_reversal')
          FROM ${pt} WHERE ${pt.teamId} = ${teamId} AND ${pt.achievementId} = ${outerAchievementId}
        ) ELSE (
          SELECT COUNT(*) FROM ${specialAwards}
          WHERE ${specialAwards.teamId} = ${teamId} AND ${specialAwards.achievementId} = ${outerAchievementId}
            AND ${specialAwards.revokedAt} IS NULL
        ) END`.mapWith(Number),
      earned: sql<string>`(
        SELECT COALESCE(SUM(${pt.amount}), 0)::numeric(12,4)::text
        FROM ${pt} WHERE ${pt.teamId} = ${teamId} AND ${pt.achievementId} = ${outerAchievementId}
      )`,
    })
    .from(achievements)
    .leftJoin(activities, eq(activities.id, achievements.activityId))
    .orderBy(sql`${achievements.kind} = 'special'`, sql`${activities.name} NULLS LAST`, asc(achievements.name));
}
