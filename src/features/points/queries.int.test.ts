import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { specialAwards, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { revokeSpecial } from "@/features/special-awards/service";
import { listTeams } from "@/features/teams/queries";
import { getTeamPoints, listTeamAchievements } from "./queries";

beforeEach(() => resetDemo(db, { DEMO_RESET: "true" }));

test("team points: balance and earned", async () => {
  const t0 = (await listTeams())[0];
  expect(await getTeamPoints(t0.id)).toEqual({ balance: "260.0000", earned: "260.0000" });
  const t9 = (await listTeams())[9];
  expect(await getTeamPoints(t9.id)).toEqual({ balance: "0.0000", earned: "0.0000" });
});

test("team achievements show counts and earned per achievement, including zero rows", async () => {
  const t0 = (await listTeams())[0];
  const list = await listTeamAchievements(t0.id);
  expect(list).toHaveLength(5);
  expect(list.find((a) => a.name === "ลงทะเบียนครบ")).toMatchObject({ count: 3, earned: "60.0000", points: 100, kind: "activity" });
  expect(list.find((a) => a.name === "ทีมนำเสนอยอดเยี่ยม")).toMatchObject({ count: 1, earned: "200.0000", kind: "special" });
  expect(list.find((a) => a.name === "สามัคคีกลุ่ม")).toMatchObject({ count: 0, earned: "0.0000" });
});

test("cancelled check-ins and revoked awards do not count", async () => {
  const t0 = (await listTeams())[0];
  const admin = (await db.query.users.findFirst({ where: eq(users.username, "demo-scrummaster") }))!;
  const actor = { id: admin.id, role: "scrum_master" as const, teamId: null };
  const award = (await db.query.specialAwards.findFirst({ where: eq(specialAwards.teamId, t0.id) }))!;
  await revokeSpecial(actor, award.id);
  const list = await listTeamAchievements(t0.id);
  expect(list.find((a) => a.name === "ทีมนำเสนอยอดเยี่ยม")).toMatchObject({ count: 0, earned: "0.0000" });
  expect(await getTeamPoints(t0.id)).toEqual({ balance: "60.0000", earned: "60.0000" });
});
