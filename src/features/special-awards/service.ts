import { and, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db, type Db, type Tx } from "@/db/client";
import { achievements, pointTransactions, specialAwards, teams, users } from "@/db/schema";
import { postLedger, reversalRows } from "@/features/points/ledger";
import { DomainError } from "@/lib/errors";
import { assertAdmin, type Actor } from "@/lib/permissions";

export type SpecialAwardRow = {
  id: number;
  teamId: number;
  teamName: string;
  achievementId: number;
  achievementName: string;
  /** The amount recorded in the ledger when awarded (numeric string). */
  amount: string;
  awardedAt: Date;
  awardedByName: string;
  revokedAt: Date | null;
};

const id = z.coerce.number().int().positive();
const awardInput = z.object({ teamId: id, achievementId: id });

type Opts = { now?: Date; db?: Db | Tx };

const lockTeam = (tx: Tx, teamId: number) =>
  tx.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).for("update");

export async function listSpecialAwards(actor: Actor): Promise<SpecialAwardRow[]> {
  assertAdmin(actor);
  const awarder = alias(users, "awarder");
  return db
    .select({
      id: specialAwards.id,
      teamId: specialAwards.teamId,
      teamName: teams.name,
      achievementId: specialAwards.achievementId,
      achievementName: achievements.name,
      amount: pointTransactions.amount,
      awardedAt: specialAwards.awardedAt,
      awardedByName: awarder.name,
      revokedAt: specialAwards.revokedAt,
    })
    .from(specialAwards)
    .innerJoin(teams, eq(teams.id, specialAwards.teamId))
    .innerJoin(achievements, eq(achievements.id, specialAwards.achievementId))
    .innerJoin(awarder, eq(awarder.id, specialAwards.awardedBy))
    .innerJoin(
      pointTransactions,
      and(
        eq(pointTransactions.specialAwardId, specialAwards.id),
        eq(pointTransactions.kind, "special_award"),
      ),
    )
    .orderBy(desc(specialAwards.awardedAt), desc(specialAwards.id));
}

export async function awardSpecial(
  actor: Actor,
  input: unknown,
  opts: Opts = {},
): Promise<{ id: number }> {
  assertAdmin(actor);
  const exec = opts.db ?? db;
  const now = opts.now ?? new Date();
  const { teamId, achievementId } = awardInput.parse(input);
  const team = await exec.query.teams.findFirst({ where: eq(teams.id, teamId) });
  if (!team) throw new DomainError("VALIDATION", "ไม่พบทีมที่เลือก");
  const achievement = await exec.query.achievements.findFirst({
    where: eq(achievements.id, achievementId),
  });
  if (!achievement) throw new DomainError("VALIDATION", "ไม่พบ achievement ที่เลือก");
  if (achievement.kind !== "special") {
    throw new DomainError("VALIDATION", "achievement นี้ไม่ใช่รางวัลพิเศษ");
  }
  return exec.transaction(async (tx) => {
    await lockTeam(tx, teamId);
    // Re-read under FOR SHARE: blocks a concurrent relink of the achievement until this commits.
    const [fresh] = await tx.select().from(achievements).where(eq(achievements.id, achievementId)).for("share");
    if (!fresh || fresh.kind !== "special") {
      throw new DomainError("CONFLICT", "achievement นี้ถูกแก้ไขระหว่างทำรายการ กรุณาลองใหม่");
    }
    const [award] = await tx
      .insert(specialAwards)
      .values({ teamId, achievementId, awardedBy: actor.id, awardedAt: now })
      .returning({ id: specialAwards.id });
    await postLedger(tx, {
      teamId,
      createdBy: actor.id,
      rows: [
        {
          kind: "special_award",
          amount: String(fresh.points),
          achievementId,
          specialAwardId: award.id,
        },
      ],
      insufficientMessage: "แต้มไม่พอ",
      now,
    });
    return { id: award.id };
  });
}

export async function revokeSpecial(actor: Actor, awardId: number, opts: Opts = {}): Promise<void> {
  assertAdmin(actor);
  const exec = opts.db ?? db;
  const now = opts.now ?? new Date();
  const award = await exec.query.specialAwards.findFirst({
    where: eq(specialAwards.id, awardId),
  });
  if (!award) throw new DomainError("NOT_FOUND", "ไม่พบรางวัล");
  await exec.transaction(async (tx) => {
    await lockTeam(tx, award.teamId);
    // Re-read under the team lock so concurrent revokes see each other's result.
    const [fresh] = await tx
      .select({ revokedAt: specialAwards.revokedAt })
      .from(specialAwards)
      .where(eq(specialAwards.id, awardId));
    if (fresh.revokedAt !== null) throw new DomainError("CONFLICT", "รางวัลนี้ถูกเพิกถอนแล้ว");
    const reversal = await reversalRows(tx, { specialAwardId: awardId });
    if (reversal.teamId !== null && reversal.teamId !== award.teamId) {
      throw new Error("Special award ledger rows belong to another team");
    }
    await postLedger(tx, {
      teamId: award.teamId,
      createdBy: actor.id,
      rows: reversal.rows,
      insufficientMessage: "ทีมใช้แต้มไปแล้ว เพิกถอนไม่ได้",
      now,
    });
    await tx
      .update(specialAwards)
      .set({ revokedAt: now, revokedBy: actor.id })
      .where(eq(specialAwards.id, awardId));
  });
}
