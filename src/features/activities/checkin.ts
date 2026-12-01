import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Db, type Tx } from "@/db/client";
import { achievements, activities, checkIns, teams, users } from "@/db/schema";
import { activePlayerCount, postLedger, reversalRows } from "@/features/points/ledger";
import { DomainError } from "@/lib/errors";
import { pgCode } from "@/lib/pg-error";
import { canCheckIn, isAdmin, type Actor } from "@/lib/permissions";
import { bangkokDate, bangkokTime } from "@/lib/time";
import { isRealDate } from "./schema";

const inputSchema = z.object({
  activityId: z.number().int().positive(),
  userId: z.number().int().positive(),
  date: z.string().refine(isRealDate).optional(),
  intent: z.enum(["check_in", "cancel"]),
});

type ActivityRow = typeof activities.$inferSelect;

const SPENT = "ทีมใช้แต้มไปแล้ว ยกเลิกไม่ได้";

export async function toggleCheckIn(
  actor: Actor,
  input: unknown,
  opts: { now?: Date; db?: Db | Tx } = {},
): Promise<{ status: "checked_in" | "cancelled"; checkinDate: string }> {
  const exec = opts.db ?? db;
  const now = opts.now ?? new Date();
  const parsed = inputSchema.parse(input);

  const target = await exec.query.users.findFirst({ where: eq(users.id, parsed.userId) });
  if (!target) throw new DomainError("NOT_FOUND", "ไม่พบผู้ใช้");
  // A deactivated player's existing check-in may still be cancelled by an admin (to fix mistakes).
  const usable = (p: { role: string; isActive: boolean; teamId: number | null }) =>
    p.role === "player" && p.teamId !== null && (p.isActive || (isAdmin(actor) && parsed.intent === "cancel"));
  if (!usable(target)) {
    throw new DomainError("VALIDATION", "ผู้ใช้นี้เช็กอินไม่ได้");
  }
  const teamId = target.teamId!; // non-null: checked by usable()

  if (!canCheckIn(actor, teamId)) {
    throw new DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์เช็กอินให้ผู้เล่นคนนี้");
  }

  const today = bangkokDate(now);
  const admin = isAdmin(actor);
  if (!admin && parsed.date !== undefined && parsed.date !== today) {
    throw new DomainError("FORBIDDEN", "เช็กอินย้อนหลังได้เฉพาะ admin");
  }
  const date = admin ? (parsed.date ?? today) : today;

  // Validates the activity against date/time rules; run before the tx (fast fail) and again on the fresh row under the lock.
  const validateActivity = (activity: ActivityRow | undefined) => {
    if (!activity) throw new DomainError("NOT_FOUND", "ไม่พบกิจกรรม");
    if (!activity.isActive) throw new DomainError("VALIDATION", "กิจกรรมนี้ปิดอยู่");
    if (date < activity.startDate || date > activity.endDate) {
      throw new DomainError(
        "VALIDATION",
        admin ? "วันที่เลือกไม่อยู่ในช่วงวันที่ของกิจกรรม" : "วันนี้ไม่อยู่ในช่วงวันที่ของกิจกรรม",
      );
    }
    if (!admin) {
      const time = bangkokTime(now);
      const range = `${activity.startTime.slice(0, 5)}–${activity.endTime.slice(0, 5)}`;
      if (time < activity.startTime) {
        throw new DomainError("VALIDATION", `ยังไม่ถึงเวลาเช็กอิน (${range})`);
      }
      if (time > activity.endTime) {
        throw new DomainError("VALIDATION", `หมดเวลาเช็กอินแล้ว (${range})`);
      }
    }
  };

  validateActivity(
    await exec.query.activities.findFirst({ where: eq(activities.id, parsed.activityId) }),
  );

  // A cancel must reverse points on the team that received them, which differs from the
  // player's current team if they moved. Find it up front so both teams are locked in id order.
  const activeCheckIn = and(
    eq(checkIns.activityId, parsed.activityId),
    eq(checkIns.userId, parsed.userId),
    eq(checkIns.checkinDate, date),
    isNull(checkIns.cancelledAt),
  );
  const [preExisting] = await exec.select({ id: checkIns.id }).from(checkIns).where(activeCheckIn);
  const preSourceTeam = preExisting
    ? (await reversalRows(exec, { checkInId: preExisting.id })).teamId
    : null;
  const lockedTeams = [...new Set([teamId, preSourceTeam ?? teamId])].sort((a, b) => a - b);

  try {
    return await exec.transaction(async (tx) => {
      // Serialize toggles per team; point-ledger rows are written in this transaction, after these locks.
      for (const id of lockedTeams) {
        await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, id)).for("update");
      }
      // Re-check the target under the lock: it may have moved team or been deactivated since the pre-check.
      // FOR SHARE waits for an in-flight edit of the player and blocks new ones until this commits,
      // so the player stays active and the team size below can't drop to 0.
      const [fresh] = await tx
        .select({ teamId: users.teamId, role: users.role, isActive: users.isActive })
        .from(users)
        .where(eq(users.id, parsed.userId))
        .for("share");
      if (!fresh || !usable(fresh)) {
        throw new DomainError("VALIDATION", "ผู้ใช้นี้เช็กอินไม่ได้");
      }
      if (fresh.teamId !== teamId) {
        if (!canCheckIn(actor, fresh.teamId!)) {
          throw new DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์เช็กอินให้ผู้เล่นคนนี้");
        }
        throw new DomainError("CONFLICT", "ผู้เล่นย้ายทีมระหว่างทำรายการ กรุณาลองใหม่");
      }
      // FOR SHARE: an in-flight edit, deactivation or delete of the activity finishes first (we then
      // validate its new state), and none can start until this commits.
      const [freshActivity] = await tx
        .select()
        .from(activities)
        .where(eq(activities.id, parsed.activityId))
        .for("share");
      validateActivity(freshActivity);
      const [existing] = await tx
        .select({ id: checkIns.id })
        .from(checkIns)
        .where(
          and(
            eq(checkIns.activityId, parsed.activityId),
            eq(checkIns.userId, parsed.userId),
            eq(checkIns.checkinDate, date),
            isNull(checkIns.cancelledAt),
          ),
        );
      if (existing && parsed.intent === "check_in") {
        return { status: "checked_in" as const, checkinDate: date };
      }
      if (!existing && parsed.intent === "cancel") {
        return { status: "cancelled" as const, checkinDate: date };
      }
      if (existing) {
        const reversal = await reversalRows(tx, { checkInId: existing.id });
        const sourceTeam = reversal.teamId ?? teamId;
        if (!lockedTeams.includes(sourceTeam)) {
          throw new DomainError("CONFLICT", "มีการเปลี่ยนแปลงระหว่างทำรายการ กรุณาลองใหม่");
        }
        await postLedger(tx, {
          teamId: sourceTeam,
          createdBy: actor.id,
          rows: reversal.rows,
          insufficientMessage: SPENT,
          now,
        });
        await tx
          .update(checkIns)
          .set({ cancelledAt: now, cancelledBy: actor.id })
          .where(eq(checkIns.id, existing.id));
        return { status: "cancelled" as const, checkinDate: date };
      }
      const [inserted] = await tx
        .insert(checkIns)
        .values({
          activityId: parsed.activityId,
          userId: parsed.userId,
          checkinDate: date,
          checkedInAt: now,
          checkedInBy: actor.id,
        })
        .returning({ id: checkIns.id });
      // Points are split by the team's active players at this moment (spec 6.3).
      const size = await activePlayerCount(tx, teamId);
      const linked = await tx
        .select({ id: achievements.id, points: achievements.points })
        .from(achievements)
        .where(
          and(eq(achievements.kind, "activity"), eq(achievements.activityId, parsed.activityId)),
        )
        .orderBy(achievements.id)
        // Waits for an in-flight relink (updateAchievement holds FOR UPDATE) and blocks new ones.
        .for("share");
      await postLedger(tx, {
        teamId,
        createdBy: actor.id,
        rows: linked.map((a) => ({
          kind: "checkin" as const,
          amount: sql`round(${a.points}::numeric / ${size}, 4)`,
          achievementId: a.id,
          checkInId: inserted.id,
        })),
        insufficientMessage: SPENT,
        now,
      });
      return { status: "checked_in" as const, checkinDate: date };
    });
  } catch (e) {
    if (pgCode(e) === "23505") {
      throw new DomainError("CONFLICT", "มีการเช็กอินซ้ำพร้อมกัน กรุณาลองใหม่");
    }
    throw e;
  }
}
