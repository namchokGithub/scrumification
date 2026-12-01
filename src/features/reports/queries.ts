import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/db/client";
import { activities, checkIns, teams, users } from "@/db/schema";
import { isRealDate } from "@/features/activities/schema";
import { listTeamAchievements } from "@/features/points/queries";
import { DomainError } from "@/lib/errors";
import { canViewReports, type Actor } from "@/lib/permissions";

const MAX_DAYS = 62;
const teamIdSchema = z.coerce.number().int().positive().max(2147483647).nullish();
const dayNumber = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86_400_000;
const date = z.string({ error: "วันที่ไม่ถูกต้อง" }).refine(isRealDate, "วันที่ไม่ถูกต้อง");

export const activityReportInput = z
  .object({
    from: date,
    to: date,
    teamId: teamIdSchema,
  })
  .superRefine((v, ctx) => {
    if (!isRealDate(v.from) || !isRealDate(v.to)) return;
    if (v.from > v.to) ctx.addIssue({ code: "custom", path: ["to"], message: "วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม" });
    else if (dayNumber(v.to) - dayNumber(v.from) + 1 > MAX_DAYS) {
      ctx.addIssue({ code: "custom", path: ["to"], message: `เลือกช่วงได้ไม่เกิน ${MAX_DAYS} วัน` });
    }
  });

function assertCanView(actor: Actor) {
  if (!canViewReports(actor)) throw new DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์ดูรายงาน");
}

export type ActivityReportRow = {
  checkInId: number;
  checkinDate: string;
  activityName: string;
  playerName: string;
  teamName: string | null;
  checkedInByName: string;
  checkedInAt: Date;
  cancelled: boolean;
};

export const ACTIVITY_REPORT_LIMIT = 2000;

/** Check-ins (including cancelled ones) in a date range; `truncated` = more rows than the limit exist. */
export async function activityReport(
  actor: Actor,
  input: unknown,
  opts: { limit?: number } = {},
): Promise<{ rows: ActivityReportRow[]; truncated: boolean }> {
  assertCanView(actor);
  const { from, to, teamId } = activityReportInput.parse(input);
  const player = alias(users, "player");
  const checker = alias(users, "checker");
  const limit = opts.limit ?? ACTIVITY_REPORT_LIMIT;
  // Team that received the points for this check-in (ledger); falls back to the player's current team
  // when the activity has no achievements.
  const teamAtCheckIn = sql`COALESCE((
    SELECT pt.team_id FROM point_transactions pt
    WHERE pt.check_in_id = ${sql.identifier("check_ins")}.${sql.identifier("id")} AND pt.kind = 'checkin'
    LIMIT 1
  ), ${player.teamId})`;
  const rows = await db
    .select({
      checkInId: checkIns.id,
      checkinDate: checkIns.checkinDate,
      activityName: activities.name,
      playerName: player.name,
      teamName: teams.name,
      checkedInByName: checker.name,
      checkedInAt: checkIns.checkedInAt,
      cancelled: sql<boolean>`${checkIns.cancelledAt} IS NOT NULL`,
    })
    .from(checkIns)
    .innerJoin(activities, eq(activities.id, checkIns.activityId))
    .innerJoin(player, eq(player.id, checkIns.userId))
    .innerJoin(checker, eq(checker.id, checkIns.checkedInBy))
    .leftJoin(teams, sql`${teams.id} = ${teamAtCheckIn}`)
    .where(
      and(
        gte(checkIns.checkinDate, from),
        lte(checkIns.checkinDate, to),
        teamId ? sql`${teamAtCheckIn} = ${teamId}` : undefined,
      ),
    )
    .orderBy(desc(checkIns.checkinDate), asc(activities.name), asc(teams.displayOrder), asc(player.name))
    .limit(limit + 1);
  return { rows: rows.slice(0, limit), truncated: rows.length > limit };
}

export type AchievementReportRow = {
  teamId: number;
  teamName: string;
  achievementId: number;
  achievementName: string;
  kind: "activity" | "special";
  count: number;
  earned: string;
};

/** Every team × achievement with counted check-ins/awards and points earned (from the ledger). */
export async function achievementReport(actor: Actor, teamIdInput?: number | null): Promise<AchievementReportRow[]> {
  assertCanView(actor);
  const teamId = teamIdSchema.parse(teamIdInput);
  const teamRows = await db
    .select({ id: teams.id, name: teams.name })
    .from(teams)
    .where(teamId ? eq(teams.id, teamId) : undefined)
    .orderBy(asc(teams.displayOrder));
  const perTeam = await Promise.all(
    teamRows.map(async (t) =>
      (await listTeamAchievements(t.id)).map((a) => ({
        teamId: t.id,
        teamName: t.name,
        achievementId: a.achievementId,
        achievementName: a.name,
        kind: a.kind,
        count: a.count,
        earned: a.earned,
      })),
    ),
  );
  return perTeam.flat();
}
