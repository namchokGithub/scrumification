import { eq, sql } from "drizzle-orm";
import { db, type Db, type Tx } from "@/db/client";
import { appSettings } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { assertAdmin, type Actor } from "@/lib/permissions";

export const LEADERBOARD_VISIBLE = "leaderboard_visible";

/** Hidden until an admin opens it (no row = false). */
export async function getLeaderboardVisible(exec: Db | Tx = db): Promise<boolean> {
  const row = await exec.query.appSettings.findFirst({ where: eq(appSettings.key, LEADERBOARD_VISIBLE) });
  return row?.value === true;
}

export async function setLeaderboardVisible(
  actor: Actor,
  visible: boolean,
  opts: { db?: Db | Tx } = {},
): Promise<void> {
  assertAdmin(actor);
  if (typeof visible !== "boolean") throw new DomainError("VALIDATION", "ข้อมูลไม่ถูกต้อง");
  await (opts.db ?? db)
    .insert(appSettings)
    .values({ key: LEADERBOARD_VISIBLE, value: visible })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: visible, updatedAt: sql`now()` } });
}
