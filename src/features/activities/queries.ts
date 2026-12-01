import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import { activities, checkIns, users } from "@/db/schema";

export type ActivitySummary = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
};

export type CheckInEntry = {
  activityId: number;
  userId: number;
  checkedInAt: Date;
  checkedInByName: string;
  userName: string;
  /** False for a deactivated player: only an admin may still cancel their check-in. */
  userActive: boolean;
};

export async function listActivitiesOn(date: string): Promise<ActivitySummary[]> {
  return db
    .select({
      id: activities.id,
      name: activities.name,
      startDate: activities.startDate,
      endDate: activities.endDate,
      startTime: activities.startTime,
      endTime: activities.endTime,
    })
    .from(activities)
    .where(
      and(eq(activities.isActive, true), lte(activities.startDate, date), gte(activities.endDate, date)),
    )
    .orderBy(asc(activities.startTime), asc(activities.name));
}

export async function listCheckIns(teamId: number, date: string): Promise<CheckInEntry[]> {
  const checker = alias(users, "checker");
  return db
    .select({
      activityId: checkIns.activityId,
      userId: checkIns.userId,
      checkedInAt: checkIns.checkedInAt,
      checkedInByName: checker.name,
      userName: users.name,
      userActive: users.isActive,
    })
    .from(checkIns)
    .innerJoin(users, eq(users.id, checkIns.userId))
    .innerJoin(checker, eq(checker.id, checkIns.checkedInBy))
    .where(
      and(
        isNull(checkIns.cancelledAt),
        eq(checkIns.checkinDate, date),
        eq(users.teamId, teamId),
        eq(users.role, "player"),
      ),
    )
    .orderBy(asc(checkIns.checkedInAt), asc(checkIns.id));
}
