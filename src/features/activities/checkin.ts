import { and, eq, inArray, isNull, sql } from "drizzle-orm";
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

/**
 * The check-in date (only admins may pick one) and a validator of the activity against the
 * date/time rules. Callers run the validator before the tx (fast fail) and again on the fresh
 * row under the lock.
 */
function checkInRules(actor: Actor, requested: string | undefined, now: Date) {
  const today = bangkokDate(now);
  const admin = isAdmin(actor);
  if (!admin && requested !== undefined && requested !== today) {
    throw new DomainError("FORBIDDEN", "เช็กอินย้อนหลังได้เฉพาะ admin");
  }
  const date = admin ? (requested ?? today) : today;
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
  return { date, validateActivity };
}

/**
 * Ledger rows for new check-ins: each gets every linked achievement's points split by the team's
 * active players at this moment (spec 6.3). Call under the team lock, after the users lock.
 */
async function checkInLedgerRows(tx: Tx, teamId: number, activityId: number, checkInIds: number[]) {
  const size = await activePlayerCount(tx, teamId);
  const linked = await tx
    .select({ id: achievements.id, points: achievements.points })
    .from(achievements)
    .where(and(eq(achievements.kind, "activity"), eq(achievements.activityId, activityId)))
    .orderBy(achievements.id)
    // Waits for an in-flight relink (updateAchievement holds FOR UPDATE) and blocks new ones.
    .for("share");
  return checkInIds.flatMap((checkInId) =>
    linked.map((a) => ({
      kind: "checkin" as const,
      amount: sql`round(${a.points}::numeric / ${size}, 4)`,
      achievementId: a.id,
      checkInId,
    })),
  );
}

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

  const { date, validateActivity } = checkInRules(actor, parsed.date, now);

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
      await postLedger(tx, {
        teamId,
        createdBy: actor.id,
        rows: await checkInLedgerRows(tx, teamId, parsed.activityId, [inserted.id]),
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

const manySchema = z.object({
  activityId: z.number().int().positive(),
  teamId: z.number().int().positive(),
  userIds: z
    .array(z.number().int().positive())
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, "รายชื่อซ้ำ"),
  date: z.string().refine(isRealDate).optional(),
});

/**
 * Checks in several players of one team for one activity in a single transaction ("เช็กอินทั้งทีม").
 * Same permission, date and time rules as toggleCheckIn. Players already checked in are skipped.
 * The list is what the caller saw: if any listed player has left the team, been deactivated or
 * isn't a player, the whole batch is refused so nobody is checked in by surprise.
 */
export async function checkInMany(
  actor: Actor,
  input: unknown,
  opts: { now?: Date; db?: Db | Tx } = {},
): Promise<{ checkedIn: number; skipped: number; checkinDate: string }> {
  const exec = opts.db ?? db;
  const now = opts.now ?? new Date();
  const parsed = manySchema.parse(input);
  if (!canCheckIn(actor, parsed.teamId)) {
    throw new DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์เช็กอินให้ทีมนี้");
  }
  const { date, validateActivity } = checkInRules(actor, parsed.date, now);
  validateActivity(await exec.query.activities.findFirst({ where: eq(activities.id, parsed.activityId) }));
  const ids = [...parsed.userIds].sort((a, b) => a - b);

  try {
    return await exec.transaction(async (tx) => {
      // Same lock order as toggleCheckIn: team, then players, then activity, then achievements.
      await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, parsed.teamId)).for("update");
      const players = await tx
        .select({ id: users.id, teamId: users.teamId, role: users.role, isActive: users.isActive })
        .from(users)
        .where(inArray(users.id, ids))
        .orderBy(users.id)
        .for("share");
      const valid = (p: (typeof players)[number]) => p.role === "player" && p.isActive && p.teamId === parsed.teamId;
      if (players.length !== ids.length || !players.every(valid)) {
        throw new DomainError("CONFLICT", "รายชื่อผู้เล่นเปลี่ยนไป กรุณาโหลดหน้าใหม่");
      }
      const [freshActivity] = await tx
        .select()
        .from(activities)
        .where(eq(activities.id, parsed.activityId))
        .for("share");
      validateActivity(freshActivity);
      const already = await tx
        .select({ userId: checkIns.userId })
        .from(checkIns)
        .where(
          and(
            eq(checkIns.activityId, parsed.activityId),
            inArray(checkIns.userId, ids),
            eq(checkIns.checkinDate, date),
            isNull(checkIns.cancelledAt),
          ),
        );
      const done = new Set(already.map((r) => r.userId));
      const todo = ids.filter((id) => !done.has(id));
      if (todo.length > 0) {
        const inserted = await tx
          .insert(checkIns)
          .values(
            todo.map((userId) => ({
              activityId: parsed.activityId,
              userId,
              checkinDate: date,
              checkedInAt: now,
              checkedInBy: actor.id,
            })),
          )
          .returning({ id: checkIns.id });
        await postLedger(tx, {
          teamId: parsed.teamId,
          createdBy: actor.id,
          rows: await checkInLedgerRows(
            tx,
            parsed.teamId,
            parsed.activityId,
            inserted.map((r) => r.id),
          ),
          insufficientMessage: SPENT,
          now,
        });
      }
      return { checkedIn: todo.length, skipped: done.size, checkinDate: date };
    });
  } catch (e) {
    if (pgCode(e) === "23505") {
      throw new DomainError("CONFLICT", "มีการเช็กอินซ้ำพร้อมกัน กรุณาลองใหม่");
    }
    throw e;
  }
}
