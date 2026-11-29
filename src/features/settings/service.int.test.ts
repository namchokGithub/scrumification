import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { appSettings, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import type { Actor } from "@/lib/permissions";
import { getLeaderboardVisible, LEADERBOARD_VISIBLE, setLeaderboardVisible } from "./service";

let admin: Actor, mentor: Actor, po: Actor;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  await db.delete(appSettings).where(eq(appSettings.key, LEADERBOARD_VISIBLE));
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const a = (x: Awaited<ReturnType<typeof u>>): Actor => ({ id: x.id, role: x.role, teamId: x.teamId });
  admin = a(await u("demo-scrummaster"));
  mentor = a(await u("demo-mentor"));
  po = a(await u("demo-po"));
});

test("hidden until an admin opens it", async () => {
  expect(await getLeaderboardVisible()).toBe(false);
});

test("admin toggles visibility (upsert)", async () => {
  await setLeaderboardVisible(admin, true);
  expect(await getLeaderboardVisible()).toBe(true);
  await setLeaderboardVisible(admin, false);
  expect(await getLeaderboardVisible()).toBe(false);
});

test("non-admins cannot toggle; non-boolean rejected", async () => {
  await expect(setLeaderboardVisible(mentor, true)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(setLeaderboardVisible(po, true)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(setLeaderboardVisible(admin, "true" as unknown as boolean)).rejects.toMatchObject({ code: "VALIDATION" });
});
