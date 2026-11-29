import { and, eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { listTeams } from "@/features/teams/queries";
import { getTeamRank, listTeamRanking } from "./queries";

beforeEach(() => resetDemo(db, { DEMO_RESET: "true" }, { now: new Date("2026-11-30T03:00:00Z") }));

test("ranks by earned points with RANK() ties, ignoring purchases", async () => {
  const r = await listTeamRanking();
  expect(r.map((t) => [t.name, t.rank, t.earned])).toEqual([
    ["มกุล 0", 1, "260.0000"], ["มกุล 2", 2, "250.0001"], ["มกุล 3", 3, "75.0000"],
    ["มกุล 1", 4, "60.0000"], ["มกุล 4", 4, "60.0000"],
    ["มกุล 5", 6, "0.0000"], ["มกุล 6", 6, "0.0000"], ["มกุล 7", 6, "0.0000"], ["มกุล 8", 6, "0.0000"], ["มกุล 9", 6, "0.0000"],
  ]);
  expect(r[0]).toMatchObject({ color: expect.stringMatching(/^#/), imagePath: "/images/teams/cluster0.png" });
});

test("teams without active players are not ranked", async () => {
  const t9 = (await listTeams())[9];
  await db.update(users).set({ isActive: false }).where(and(eq(users.teamId, t9.id), eq(users.role, "player")));
  expect((await listTeamRanking()).map((t) => t.name)).not.toContain("มกุล 9");
  expect(await getTeamRank(t9.id)).toBeNull();
});

test("getTeamRank returns rank and total", async () => {
  const t2 = (await listTeams())[2];
  expect(await getTeamRank(t2.id)).toEqual({ rank: 2, total: 10 });
});
