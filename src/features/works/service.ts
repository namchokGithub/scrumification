import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { works } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { assertAdmin, type Actor } from "@/lib/permissions";
import { workInputSchema } from "./schema";

export type WorkRow = { id: number; name: string };

const notFound = () => new DomainError("NOT_FOUND", "ไม่พบงาน");

export async function listWorks(actor: Actor): Promise<WorkRow[]> {
  assertAdmin(actor);
  return db.select({ id: works.id, name: works.name }).from(works).orderBy(asc(works.name));
}

export async function createWork(actor: Actor, input: unknown): Promise<{ id: number }> {
  assertAdmin(actor);
  const data = workInputSchema.parse(input);
  const [row] = await db.insert(works).values(data).returning({ id: works.id });
  return { id: row.id };
}

export async function updateWork(actor: Actor, id: number, input: unknown): Promise<void> {
  assertAdmin(actor);
  const data = workInputSchema.parse(input);
  const updated = await db
    .update(works)
    .set({ ...data, updatedAt: sql`now()` })
    .where(eq(works.id, id))
    .returning({ id: works.id });
  if (updated.length === 0) throw notFound();
}

export async function deleteWork(actor: Actor, id: number): Promise<void> {
  assertAdmin(actor);
  const deleted = await db.delete(works).where(eq(works.id, id)).returning({ id: works.id });
  if (deleted.length === 0) throw notFound();
}
