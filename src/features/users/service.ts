import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { teams, users, type Role } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { hashPassword } from "@/lib/password";
import { assertAdmin, type Actor } from "@/lib/permissions";
import { createUserSchema, updateUserSchema } from "./schema";

export type UserListItem = {
  id: number;
  name: string;
  username: string;
  role: Role;
  teamId: number | null;
  teamName: string | null;
  position: string | null;
  isActive: boolean;
  isProtected: boolean;
};

const pgCode = (e: unknown): string | undefined => {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.cause?.code ?? err?.code;
};

const usernameTaken = () => new DomainError("CONFLICT", "ชื่อผู้ใช้นี้มีอยู่แล้ว");

async function assertTeamExists(teamId: number | null) {
  if (teamId === null) return;
  const t = await db.query.teams.findFirst({ where: eq(teams.id, teamId) });
  if (!t) throw new DomainError("VALIDATION", "ไม่พบทีมที่เลือก");
}

async function loadTarget(id: number) {
  const target = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!target) throw new DomainError("NOT_FOUND", "ไม่พบผู้ใช้");
  if (target.isProtected) throw new DomainError("PROTECTED", "บัญชีตัวอย่างแก้ไขไม่ได้");
  return target;
}

const selfLockout = () =>
  new DomainError("FORBIDDEN", "ไม่สามารถปิดใช้งาน ลบ หรือเปลี่ยน role ของบัญชีตัวเองได้");

export async function listUsers(actor: Actor): Promise<UserListItem[]> {
  assertAdmin(actor);
  return db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      role: users.role,
      teamId: users.teamId,
      teamName: teams.name,
      position: users.position,
      isActive: users.isActive,
      isProtected: users.isProtected,
    })
    .from(users)
    .leftJoin(teams, eq(users.teamId, teams.id))
    .orderBy(sql`${teams.displayOrder} asc nulls last`, asc(users.role), asc(users.username));
}

export async function createUser(actor: Actor, input: unknown): Promise<{ id: number }> {
  assertAdmin(actor);
  const data = createUserSchema.parse(input);
  if (await db.query.users.findFirst({ where: eq(users.username, data.username) })) {
    throw usernameTaken();
  }
  await assertTeamExists(data.teamId);
  const passwordHash = await hashPassword(data.password);
  try {
    const [row] = await db
      .insert(users)
      .values({
        name: data.name,
        username: data.username,
        passwordHash,
        role: data.role,
        teamId: data.teamId,
        position: data.position,
      })
      .returning({ id: users.id });
    return { id: row.id };
  } catch (e) {
    if (pgCode(e) === "23505") throw usernameTaken();
    throw e;
  }
}

export async function updateUser(actor: Actor, id: number, input: unknown): Promise<void> {
  assertAdmin(actor);
  const data = updateUserSchema.parse(input);
  const target = await loadTarget(id);
  if (target.id === actor.id && data.role !== target.role) throw selfLockout();
  const clash = await db.query.users.findFirst({
    where: and(eq(users.username, data.username), ne(users.id, id)),
  });
  if (clash) throw usernameTaken();
  await assertTeamExists(data.teamId);
  const passwordHash = data.password ? await hashPassword(data.password) : undefined;
  try {
    await db
      .update(users)
      .set({
        name: data.name,
        username: data.username,
        role: data.role,
        teamId: data.teamId,
        position: data.position,
        ...(passwordHash ? { passwordHash } : {}),
        updatedAt: sql`now()`,
      })
      .where(eq(users.id, id));
  } catch (e) {
    if (pgCode(e) === "23505") throw usernameTaken();
    throw e;
  }
}

export async function setUserActive(actor: Actor, id: number, isActive: boolean): Promise<void> {
  assertAdmin(actor);
  if (typeof isActive !== "boolean") throw new DomainError("VALIDATION", "ข้อมูลไม่ถูกต้อง");
  const target = await loadTarget(id);
  if (target.id === actor.id && !isActive) throw selfLockout();
  await db.update(users).set({ isActive, updatedAt: sql`now()` }).where(eq(users.id, id));
}

export async function deleteUser(actor: Actor, id: number): Promise<void> {
  assertAdmin(actor);
  const target = await loadTarget(id);
  if (target.id === actor.id) throw selfLockout();
  try {
    await db.delete(users).where(eq(users.id, id));
  } catch (e) {
    if (pgCode(e) === "23503") {
      throw new DomainError("CONFLICT", "ผู้ใช้นี้มีประวัติในระบบ ให้ปิดใช้งานแทนการลบ");
    }
    throw e;
  }
}
