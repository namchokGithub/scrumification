import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Db, type Tx } from "@/db/client";
import { individualAwards, teams, userIndividualAwards, users } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { pgCode } from "@/lib/pg-error";
import { assertAdmin, type Actor } from "@/lib/permissions";
import { individualAwardInputSchema } from "./schema";

export type IndividualAwardRow = { id: number; name: string; detail: string | null; grantCount: number };
export type IndividualGrant = {
  id: number;
  awardName: string;
  awardDetail: string | null;
  userName: string;
  teamName: string | null;
  awardedAt: Date;
};
export type PlayerOption = { id: number; name: string; teamName: string | null };

const nameTaken = (e: unknown) =>
  pgCode(e) === "23505" ? new DomainError("CONFLICT", "มีรางวัลชื่อนี้แล้ว") : e;

async function loadAward(id: number) {
  const row = await db.query.individualAwards.findFirst({ where: eq(individualAwards.id, id) });
  if (!row) throw new DomainError("NOT_FOUND", "ไม่พบรางวัล");
  return row;
}

export async function listIndividualAwards(actor: Actor): Promise<IndividualAwardRow[]> {
  assertAdmin(actor);
  return db
    .select({
      id: individualAwards.id,
      name: individualAwards.name,
      detail: individualAwards.detail,
      grantCount: sql<number>`(SELECT COUNT(*) FROM ${userIndividualAwards} g
        WHERE g.individual_award_id = ${sql.identifier("individual_awards")}.${sql.identifier("id")})`.mapWith(Number),
    })
    .from(individualAwards)
    .orderBy(asc(individualAwards.name));
}

export async function createIndividualAward(actor: Actor, input: unknown): Promise<{ id: number }> {
  assertAdmin(actor);
  const data = individualAwardInputSchema.parse(input);
  try {
    const [row] = await db.insert(individualAwards).values(data).returning({ id: individualAwards.id });
    return { id: row.id };
  } catch (e) {
    throw nameTaken(e);
  }
}

export async function updateIndividualAward(actor: Actor, id: number, input: unknown): Promise<void> {
  assertAdmin(actor);
  const data = individualAwardInputSchema.parse(input);
  await loadAward(id);
  try {
    await db
      .update(individualAwards)
      .set({ ...data, updatedAt: sql`now()` })
      .where(eq(individualAwards.id, id));
  } catch (e) {
    throw nameTaken(e);
  }
}

export async function deleteIndividualAward(actor: Actor, id: number): Promise<void> {
  assertAdmin(actor);
  await loadAward(id);
  try {
    await db.delete(individualAwards).where(eq(individualAwards.id, id));
  } catch (e) {
    if (pgCode(e) === "23503") {
      throw new DomainError("CONFLICT", "รางวัลนี้มอบให้ผู้ใช้แล้ว ถอนการมอบก่อนจึงลบได้");
    }
    throw e;
  }
}

const idSchema = z.coerce.number().int().positive();
const grantInput = z.object({ individualAwardId: idSchema, userId: idSchema });

export async function grantIndividualAward(
  actor: Actor,
  input: unknown,
  opts: { now?: Date; db?: Db | Tx } = {},
): Promise<{ id: number }> {
  assertAdmin(actor);
  const exec = opts.db ?? db;
  const { individualAwardId, userId } = grantInput.parse(input);
  const award = await exec.query.individualAwards.findFirst({ where: eq(individualAwards.id, individualAwardId) });
  if (!award) throw new DomainError("VALIDATION", "ไม่พบรางวัลที่เลือก");
  try {
    return await exec.transaction(async (tx) => {
      // FOR SHARE waits for an in-flight edit of the player (e.g. deactivation) and blocks new
      // ones until the grant is written, so only an active player can receive it.
      const [user] = await tx
        .select({ role: users.role, isActive: users.isActive })
        .from(users)
        .where(eq(users.id, userId))
        .for("share");
      if (!user) throw new DomainError("VALIDATION", "ไม่พบผู้ใช้ที่เลือก");
      if (user.role !== "player" || !user.isActive) {
        throw new DomainError("VALIDATION", "มอบรางวัลรายบุคคลได้เฉพาะผู้เล่นที่ใช้งานอยู่");
      }
      const [row] = await tx
        .insert(userIndividualAwards)
        .values({ userId, individualAwardId, awardedBy: actor.id, awardedAt: opts.now ?? new Date() })
        .returning({ id: userIndividualAwards.id });
      return { id: row.id };
    });
  } catch (e) {
    if (pgCode(e) === "23505") throw new DomainError("CONFLICT", "ผู้เล่นคนนี้ได้รับรางวัลนี้แล้ว");
    // The award or player was deleted after the pre-check.
    if (pgCode(e) === "23503") throw new DomainError("VALIDATION", "ไม่พบรางวัลหรือผู้เล่นที่เลือก อาจถูกลบไปแล้ว");
    throw e;
  }
}

export async function revokeIndividualGrant(actor: Actor, grantId: number): Promise<void> {
  assertAdmin(actor);
  const deleted = await db
    .delete(userIndividualAwards)
    .where(eq(userIndividualAwards.id, grantId))
    .returning({ id: userIndividualAwards.id });
  if (deleted.length === 0) throw new DomainError("NOT_FOUND", "ไม่พบการมอบรางวัล");
}

/** Public: shown on the leaderboard. */
export async function listIndividualGrants(): Promise<IndividualGrant[]> {
  return db
    .select({
      id: userIndividualAwards.id,
      awardName: individualAwards.name,
      awardDetail: individualAwards.detail,
      userName: users.name,
      teamName: teams.name,
      awardedAt: userIndividualAwards.awardedAt,
    })
    .from(userIndividualAwards)
    .innerJoin(individualAwards, eq(individualAwards.id, userIndividualAwards.individualAwardId))
    .innerJoin(users, eq(users.id, userIndividualAwards.userId))
    .leftJoin(teams, eq(teams.id, users.teamId))
    .orderBy(asc(individualAwards.name), asc(userIndividualAwards.awardedAt), asc(userIndividualAwards.id));
}

export async function listActivePlayers(actor: Actor): Promise<PlayerOption[]> {
  assertAdmin(actor);
  return db
    .select({ id: users.id, name: users.name, teamName: teams.name })
    .from(users)
    .leftJoin(teams, eq(teams.id, users.teamId))
    .where(and(eq(users.role, "player"), eq(users.isActive, true)))
    .orderBy(sql`${teams.displayOrder} NULLS LAST`, asc(users.name));
}
