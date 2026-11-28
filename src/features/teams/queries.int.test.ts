import { and, eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { getTeamWithMembers, listTeams } from "./queries";

beforeEach(() => resetDemo(db, { DEMO_RESET: "true" }));

test("listTeams returns 10 teams in order", async () => {
  const t = await listTeams();
  expect(t.map((x) => x.name)).toEqual(Array.from({ length: 10 }, (_, i) => `มกุล ${i}`));
});

test("team 0 members split by role, inactive hidden, leader first", async () => {
  const t0 = (await listTeams())[0];
  await db.update(users).set({ isActive: false }).where(eq(users.username, "p0-2"));
  const r = await getTeamWithMembers(t0.id);
  expect(r!.mentors.map((m) => m.name)).toContain("พี่เลี้ยงตัวอย่าง");
  expect(r!.players.some((p) => p.name === "ผู้เล่นตัวอย่าง")).toBe(true);
  expect(r!.players.find((p) => p.position === "ประธานมกุล")).toBe(r!.players[0]);
  expect(
    await db.$count(users, and(eq(users.teamId, t0.id), eq(users.role, "player"), eq(users.isActive, true))),
  ).toBe(r!.players.length);
});

test("unknown team returns null", async () => {
  expect(await getTeamWithMembers(999999)).toBeNull();
});
