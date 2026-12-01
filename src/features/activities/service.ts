import { and, asc, desc, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { achievements, activities, checkIns } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { pgCode } from "@/lib/pg-error";
import { assertAdmin, type Actor } from "@/lib/permissions";
import { activityInputSchema } from "./schema";

export type ActivityRow = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
};

async function loadActivity(id: number) {
  const row = await db.query.activities.findFirst({ where: eq(activities.id, id) });
  if (!row) throw new DomainError("NOT_FOUND", "ไม่พบกิจกรรม");
  return row;
}

export async function listActivities(actor: Actor): Promise<ActivityRow[]> {
  assertAdmin(actor);
  return db
    .select({
      id: activities.id,
      name: activities.name,
      startDate: activities.startDate,
      endDate: activities.endDate,
      startTime: activities.startTime,
      endTime: activities.endTime,
      isActive: activities.isActive,
    })
    .from(activities)
    .orderBy(desc(activities.startDate), asc(activities.startTime), asc(activities.id));
}

export async function createActivity(actor: Actor, input: unknown): Promise<{ id: number }> {
  assertAdmin(actor);
  const data = activityInputSchema.parse(input);
  const [row] = await db.insert(activities).values(data).returning({ id: activities.id });
  return { id: row.id };
}

export async function updateActivity(actor: Actor, id: number, input: unknown): Promise<void> {
  assertAdmin(actor);
  const data = activityInputSchema.parse(input);
  await loadActivity(id);
  await db.transaction(async (tx) => {
    // Check-ins hold FOR SHARE on the activity, so this lock waits for them and the check below sees their rows.
    await tx.select({ id: activities.id }).from(activities).where(eq(activities.id, id)).for("update");
    // Don't strand active check-ins outside the dates: they could no longer be corrected.
    const outside = await tx
      .selectDistinct({ date: checkIns.checkinDate })
      .from(checkIns)
      .where(
        and(
          eq(checkIns.activityId, id),
          isNull(checkIns.cancelledAt),
          or(lt(checkIns.checkinDate, data.startDate), gt(checkIns.checkinDate, data.endDate)),
        ),
      )
      .orderBy(checkIns.checkinDate)
      .limit(3);
    if (outside.length > 0) {
      const dates = outside.map(({ date }) => date.split("-").reverse().join("/")).join(", ");
      throw new DomainError("CONFLICT", `มีเช็กอินวันที่ ${dates} อยู่นอกช่วงใหม่ ยกเลิกเช็กอินก่อนหรือเลือกช่วงให้ครอบคลุม`);
    }
    await tx
      .update(activities)
      .set({ ...data, updatedAt: sql`now()` })
      .where(eq(activities.id, id));
  });
}

export async function setActivityActive(actor: Actor, id: number, isActive: boolean): Promise<void> {
  assertAdmin(actor);
  if (typeof isActive !== "boolean") throw new DomainError("VALIDATION", "ข้อมูลไม่ถูกต้อง");
  await loadActivity(id);
  await db.update(activities).set({ isActive, updatedAt: sql`now()` }).where(eq(activities.id, id));
}

export async function deleteActivity(actor: Actor, id: number): Promise<void> {
  assertAdmin(actor);
  await loadActivity(id);
  if ((await db.$count(checkIns, eq(checkIns.activityId, id))) > 0) {
    throw new DomainError("CONFLICT", "กิจกรรมนี้มีการเช็กอินแล้ว ให้ปิดใช้งานแทนการลบ");
  }
  if ((await db.$count(achievements, eq(achievements.activityId, id))) > 0) {
    throw new DomainError("CONFLICT", "กิจกรรมนี้มี achievement ผูกอยู่ ลบ achievement ก่อนหรือปิดใช้งานกิจกรรมแทน");
  }
  try {
    await db.delete(activities).where(eq(activities.id, id));
  } catch (e) {
    if (pgCode(e) === "23503") {
      throw new DomainError("CONFLICT", "กิจกรรมนี้มีการเช็กอินแล้ว ให้ปิดใช้งานแทนการลบ");
    }
    throw e;
  }
}
