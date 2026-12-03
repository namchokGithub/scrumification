import { and, asc, eq, ilike, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { teams, userRole, users, type Role } from "@/db/schema";
import { CsvImportError, DomainError } from "@/lib/errors";
import { pgCode } from "@/lib/pg-error";
import { hashPassword } from "@/lib/password";
import { assertAdmin, type Actor } from "@/lib/permissions";
import { FILE_TOO_LARGE, MAX_IMPORT_BYTES, parseUserCsv } from "./csv";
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

/** List filters from the URL: anything invalid is dropped instead of failing the page. */
const userFilterSchema = z.object({
  q: z.string().trim().min(1).max(100).optional().catch(undefined),
  team: z
    .union([z.literal("none"), z.coerce.number().int().positive().max(2147483647)])
    .optional()
    .catch(undefined),
  role: z.enum(userRole.enumValues).optional().catch(undefined),
  status: z.enum(["active", "inactive"]).optional().catch(undefined),
});
export type UserFilter = z.infer<typeof userFilterSchema>;

export function parseUserFilter(input: unknown): UserFilter {
  return userFilterSchema.parse(input ?? {});
}

const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

export async function listUsers(actor: Actor, filter: unknown = {}): Promise<UserListItem[]> {
  assertAdmin(actor);
  const f = parseUserFilter(filter);
  const where = and(
    f.q ? or(ilike(users.name, likePattern(f.q)), ilike(users.username, likePattern(f.q))) : undefined,
    f.team === "none" ? isNull(users.teamId) : f.team !== undefined ? eq(users.teamId, f.team) : undefined,
    f.role ? eq(users.role, f.role) : undefined,
    f.status ? eq(users.isActive, f.status === "active") : undefined,
  );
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
    .where(where)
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
    await db.transaction(async (tx) => {
      // Lock teams before the user row, the same order as check-ins (teams FOR UPDATE → user FOR SHARE).
      // Otherwise the team_id foreign-key check (FOR KEY SHARE on the team) can deadlock with them.
      const teamIds = [...new Set([target.teamId, data.teamId].filter((t): t is number => t !== null))];
      for (const teamId of teamIds.sort((a, b) => a - b)) {
        await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).for("update");
      }
      await tx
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
    });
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

/** Imports players from CSV text. All rows are validated first; any problem means nothing is saved. */
export async function importUsersCsv(actor: Actor, csvText: string): Promise<{ created: number }> {
  assertAdmin(actor);
  if (Buffer.byteLength(csvText, "utf8") > MAX_IMPORT_BYTES) {
    throw new CsvImportError([{ row: 0, message: FILE_TOO_LARGE }]);
  }
  const allTeams = await db
    .select({ id: teams.id, name: teams.name, displayOrder: teams.displayOrder })
    .from(teams);
  const parsed = parseUserCsv(csvText, allTeams);
  if (!parsed.ok) throw new CsvImportError(parsed.errors);

  const taken = new Set(
    (
      await db
        .select({ username: users.username })
        .from(users)
        .where(inArray(users.username, parsed.rows.map((r) => r.username)))
    ).map((u) => u.username),
  );
  const clashes = parsed.rows
    .filter((r) => taken.has(r.username))
    .map((r) => ({ row: r.row, message: `ชื่อผู้ใช้ ${r.username} มีอยู่ในระบบแล้ว` }));
  if (clashes.length > 0) throw new CsvImportError(clashes);

  const values: (typeof users.$inferInsert)[] = [];
  for (const r of parsed.rows) {
    values.push({
      name: r.name,
      username: r.username,
      passwordHash: await hashPassword(r.password),
      role: "player" as const,
      teamId: r.teamId,
      position: r.position,
    });
  }
  try {
    await db.transaction(async (tx) => {
      await tx.insert(users).values(values);
    });
  } catch (e) {
    if (pgCode(e) === "23505") {
      throw new CsvImportError([{ row: 0, message: "มีชื่อผู้ใช้ซ้ำกับที่เพิ่งสร้าง กรุณาลองใหม่" }]);
    }
    throw e;
  }
  return { created: values.length };
}
