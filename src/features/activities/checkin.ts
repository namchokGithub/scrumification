import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, type Db, type Tx } from "@/db/client";
import { activities, checkIns, teams, users } from "@/db/schema";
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
  if (target.role !== "player" || !target.isActive || target.teamId === null) {
    throw new DomainError("VALIDATION", "ผู้ใช้นี้เช็กอินไม่ได้");
  }
  const teamId = target.teamId;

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

  try {
    return await exec.transaction(async (tx) => {
      // Serialize toggles per team. Slice 3 writes point-ledger rows in this transaction, after this lock.
      await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).for("update");
      // Re-check the target under the lock: it may have moved team or been deactivated since the pre-check.
      const [fresh] = await tx
        .select({ teamId: users.teamId, role: users.role, isActive: users.isActive })
        .from(users)
        .where(eq(users.id, parsed.userId));
      if (!fresh || fresh.role !== "player" || !fresh.isActive || fresh.teamId === null) {
        throw new DomainError("VALIDATION", "ผู้ใช้นี้เช็กอินไม่ได้");
      }
      if (fresh.teamId !== teamId) {
        if (!canCheckIn(actor, fresh.teamId)) {
          throw new DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์เช็กอินให้ผู้เล่นคนนี้");
        }
        throw new DomainError("CONFLICT", "ผู้เล่นย้ายทีมระหว่างทำรายการ กรุณาลองใหม่");
      }
      const [freshActivity] = await tx
        .select()
        .from(activities)
        .where(eq(activities.id, parsed.activityId));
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
        await tx
          .update(checkIns)
          .set({ cancelledAt: now, cancelledBy: actor.id })
          .where(eq(checkIns.id, existing.id));
        return { status: "cancelled" as const, checkinDate: date };
      }
      await tx.insert(checkIns).values({
        activityId: parsed.activityId,
        userId: parsed.userId,
        checkinDate: date,
        checkedInAt: now,
        checkedInBy: actor.id,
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
