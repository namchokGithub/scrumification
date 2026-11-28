import { eq, sql } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { achievements, pointTransactions, specialAwards, teams, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { listTeams } from "@/features/teams/queries";
import { assertLedgerConsistent } from "./invariant";
import { activePlayerCount, postLedger, reversalRows, type LedgerRow } from "./ledger";

let teamId: number, userId: number, achId: number, awardId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  teamId = (await listTeams())[9].id; // team 9 has no seeded history
  userId = (await db.query.users.findFirst({ where: eq(users.username, "demo-scrummaster") }))!.id;
  const [a] = await db
    .insert(achievements)
    .values({ name: "ทดสอบ", points: 10, kind: "special" })
    .returning();
  achId = a.id;
  const [aw] = await db
    .insert(specialAwards)
    .values({ teamId, achievementId: achId, awardedBy: userId, awardedAt: new Date() })
    .returning();
  awardId = aw.id;
});

const post = (rows: LedgerRow[]) =>
  db.transaction(async (tx) => {
    await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).for("update");
    return postLedger(tx, { teamId, createdBy: userId, rows, insufficientMessage: "แต้มไม่พอ" });
  });
const balance = async () =>
  (await db.query.teams.findFirst({ where: eq(teams.id, teamId) }))!.pointBalance;
const award = (amount: LedgerRow["amount"]): LedgerRow => ({
  kind: "special_award",
  amount,
  achievementId: achId,
  specialAwardId: awardId,
});

test("posting rows updates balance in the same transaction", async () => {
  expect(await post([award(sql`round(10::numeric / 3, 4)`)])).toEqual({ balance: "3.3333" });
  await assertLedgerConsistent(db);
});

test("empty rows write nothing and return the current balance", async () => {
  expect(await post([])).toEqual({ balance: "0.0000" });
  expect(await db.$count(pointTransactions, eq(pointTransactions.teamId, teamId))).toBe(0);
});

test("a post that would go negative writes nothing", async () => {
  await post([award("10")]);
  await expect(
    post([{ ...award("-10.0001"), kind: "special_award_reversal" }]),
  ).rejects.toMatchObject({ code: "CONFLICT", message: "แต้มไม่พอ" });
  expect(await balance()).toBe("10.0000");
  expect(await db.$count(pointTransactions, eq(pointTransactions.teamId, teamId))).toBe(1);
  await assertLedgerConsistent(db);
});

test("reversalRows mirrors the source rows with the opposite sign", async () => {
  await post([award("7.1234")]);
  const { teamId: sourceTeam, rows: rev } = await reversalRows(db, { specialAwardId: awardId });
  expect(sourceTeam).toBe(teamId);
  expect(rev).toHaveLength(1);
  expect(rev[0]).toMatchObject({
    kind: "special_award_reversal",
    achievementId: achId,
    specialAwardId: awardId,
  });
  await post(rev);
  expect(await balance()).toBe("0.0000");
  await assertLedgerConsistent(db);
});

test("assertLedgerConsistent detects a balance that drifted from the ledger", async () => {
  await db.update(teams).set({ pointBalance: "1" }).where(eq(teams.id, teamId));
  await expect(assertLedgerConsistent(db)).rejects.toThrow(/มกุล 9/);
});

test("activePlayerCount counts only active players of the team", async () => {
  const t0 = (await listTeams())[0];
  expect(await activePlayerCount(db, t0.id)).toBe(5); // 4 players + demo-player
  await db.update(users).set({ isActive: false }).where(eq(users.username, "p0-1"));
  expect(await activePlayerCount(db, t0.id)).toBe(4);
});
