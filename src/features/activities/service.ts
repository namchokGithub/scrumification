import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { activities } from "@/db/schema";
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
  await db
    .update(activities)
    .set({ ...data, updatedAt: sql`now()` })
    .where(eq(activities.id, id));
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
  try {
    await db.delete(activities).where(eq(activities.id, id));
  } catch (e) {
    if (pgCode(e) === "23503") {
      throw new DomainError("CONFLICT", "กิจกรรมนี้มีการเช็กอินแล้ว ให้ปิดใช้งานแทนการลบ");
    }
    throw e;
  }
}
