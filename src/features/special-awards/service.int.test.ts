import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { achievements, specialAwards, teams, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { backendPid, blockedByOrTimeout, gate } from "@/test/race";
import { assertLedgerConsistent } from "@/features/points/invariant";
import { listTeams } from "@/features/teams/queries";
import type { Actor } from "@/lib/permissions";
import { awardSpecial, listSpecialAwards, revokeSpecial } from "./service";

let admin: Actor, mentor: Actor, team9: number, special: number, activityAch: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) =>
    (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const sm = await u("demo-scrummaster"),
    m = await u("demo-mentor");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor = { id: m.id, role: "mentor", teamId: m.teamId };
  team9 = (await listTeams())[9].id;
  special = (
    await db
      .insert(achievements)
      .values({ name: "รางวัลทดสอบ", points: 100, kind: "special" })
      .returning()
  )[0].id;
  const act = (await db.query.activities.findFirst())!;
  activityAch = (
    await db
      .insert(achievements)
      .values({ name: "ทดสอบกิจกรรม", points: 10, kind: "activity", activityId: act.id })
      .returning()
  )[0].id;
});
const bal = async () =>
  (await db.query.teams.findFirst({ where: eq(teams.id, team9) }))!.pointBalance;

test("non-admin cannot award, revoke or list", async () => {
  await expect(awardSpecial(mentor, { teamId: team9, achievementId: special })).rejects.toMatchObject({ code: "FORBIDDEN" });
  const { id } = await awardSpecial(admin, { teamId: team9, achievementId: special });
  await expect(revokeSpecial(mentor, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(listSpecialAwards(mentor)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("award adds points; the same award can be given twice; revoke reverses one", async () => {
  const a = await awardSpecial(admin, { teamId: team9, achievementId: special });
  await awardSpecial(admin, { teamId: String(team9), achievementId: String(special) });
  expect(await bal()).toBe("200.0000");
  await revokeSpecial(admin, a.id);
  expect(await bal()).toBe("100.0000");
  await expect(revokeSpecial(admin, a.id)).rejects.toMatchObject({ code: "CONFLICT", message: "รางวัลนี้ถูกเพิกถอนแล้ว" });
  expect((await listSpecialAwards(admin)).find((r) => r.id === a.id)).toMatchObject({
    teamName: "มกุล 9",
    achievementName: "รางวัลทดสอบ",
    amount: "100.0000",
    awardedByName: "ScrumMaster ตัวอย่าง",
  });
  await assertLedgerConsistent(db);
});

test("activity achievement cannot be awarded; unknown team/achievement rejected", async () => {
  await expect(awardSpecial(admin, { teamId: team9, achievementId: activityAch })).rejects.toMatchObject({ code: "VALIDATION", message: "achievement นี้ไม่ใช่รางวัลพิเศษ" });
  await expect(awardSpecial(admin, { teamId: 999999, achievementId: special })).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบทีมที่เลือก" });
  await expect(awardSpecial(admin, { teamId: team9, achievementId: 999999 })).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบ achievement ที่เลือก" });
});

test("unknown award id is NOT_FOUND", async () => {
  await expect(revokeSpecial(admin, 999999)).rejects.toMatchObject({ code: "NOT_FOUND", message: "ไม่พบรางวัล" });
});

test("revoke after the team spent the points is refused and changes nothing", async () => {
  const a = await awardSpecial(admin, { teamId: team9, achievementId: special });
  await db.update(teams).set({ pointBalance: "50" }).where(eq(teams.id, team9));
  await expect(revokeSpecial(admin, a.id)).rejects.toMatchObject({ code: "CONFLICT", message: "ทีมใช้แต้มไปแล้ว เพิกถอนไม่ได้" });
  expect((await db.query.specialAwards.findFirst({ where: eq(specialAwards.id, a.id) }))!.revokedAt).toBeNull();
});

test("concurrent revokes of the same award: exactly one succeeds", async () => {
  const a = await awardSpecial(admin, { teamId: team9, achievementId: special });
  const r = await Promise.allSettled([revokeSpecial(admin, a.id), revokeSpecial(admin, a.id)]);
  expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(await bal()).toBe("0.0000");
  await assertLedgerConsistent(db);
});

test("history shows the amount actually awarded, not the achievement's current points", async () => {
  const a = await awardSpecial(admin, { teamId: team9, achievementId: special });
  await db.update(achievements).set({ points: 999 }).where(eq(achievements.id, special));
  expect((await listSpecialAwards(admin)).find((r) => r.id === a.id)).toMatchObject({
    amount: "100.0000",
  });
});

test("D1: an award waits for an in-flight relink of its achievement, then refuses", async () => {
  const act = (await db.query.activities.findFirst())!;
  const locked = gate(), commit = gate();
  let pid = 0;
  const relinking = db.transaction(async (tx) => {
    await tx.select().from(achievements).where(eq(achievements.id, special)).for("update");
    await tx.update(achievements).set({ kind: "activity", activityId: act.id }).where(eq(achievements.id, special));
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  const awarding = awardSpecial(admin, { teamId: team9, achievementId: special });
  awarding.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  commit.open();
  await relinking;
  await expect(awarding).rejects.toMatchObject({ code: "CONFLICT" });
  expect(await db.$count(specialAwards, eq(specialAwards.achievementId, special))).toBe(0);
  await assertLedgerConsistent(db);
});
