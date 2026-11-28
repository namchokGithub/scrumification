import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import type { Actor } from "@/lib/permissions";
import { hashPassword, verifyPassword } from "@/lib/password";
import { normalizeUsername } from "@/lib/username";

export type CurrentUser = Actor & {
  name: string;
  username: string;
  isProtected: boolean;
};

type UserRow = typeof users.$inferSelect;

function toCurrentUser(u: UserRow): CurrentUser {
  return {
    id: u.id,
    role: u.role,
    teamId: u.teamId,
    name: u.name,
    username: u.username,
    isProtected: u.isProtected,
  };
}

// Compared against when the username is unknown, so timing does not reveal it.
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword("dummy-password-for-timing");
  return dummyHash;
}

export async function verifyCredentials(
  username: string,
  password: string,
): Promise<CurrentUser | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, normalizeUsername(username)))
    .limit(1);
  const ok = await verifyPassword(password, user ? user.passwordHash : await getDummyHash());
  if (!user || !ok || !user.isActive) return null;
  return toCurrentUser(user);
}

export async function loadActiveUser(id: number): Promise<CurrentUser | null> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user || !user.isActive) return null;
  return toCurrentUser(user);
}
