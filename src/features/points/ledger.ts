import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";
import { pointKind, pointTransactions, teams, users } from "@/db/schema";
import { DomainError } from "@/lib/errors";

export type LedgerKind = (typeof pointKind.enumValues)[number];

export type LedgerRow = {
  kind: LedgerKind;
  /** A numeric string or an SQL expression evaluated by Postgres; never JS float math. */
  amount: SQL | string;
  achievementId?: number;
  checkInId?: number;
  specialAwardId?: number;
  purchaseId?: number;
};

function isBalanceCheck(e: unknown): boolean {
  const err = e as { constraint_name?: string; cause?: { constraint_name?: string } };
  return (err?.cause?.constraint_name ?? err?.constraint_name) === "teams_point_balance_nonneg";
}

/**
 * The only way to change points. Inserts ledger rows and moves the team balance by their sum.
 * The caller MUST already hold `SELECT ... FROM teams WHERE id = teamId FOR UPDATE` in `tx`.
 * If the balance would go negative, throws DomainError("CONFLICT", insufficientMessage)
 * and the surrounding transaction rolls back.
 */
export async function postLedger(
  tx: Tx,
  args: {
    teamId: number;
    createdBy: number;
    rows: LedgerRow[];
    insufficientMessage: string;
    now?: Date;
  },
): Promise<{ balance: string }> {
  const { teamId, createdBy, rows, insufficientMessage } = args;
  if (rows.length === 0) {
    const [t] = await tx
      .select({ balance: teams.pointBalance })
      .from(teams)
      .where(eq(teams.id, teamId));
    return { balance: t.balance };
  }
  const createdAt = args.now ?? new Date();
  try {
    const inserted = await tx
      .insert(pointTransactions)
      .values(
        rows.map((r) => ({
          teamId,
          createdBy,
          createdAt,
          kind: r.kind,
          amount: r.amount,
          achievementId: r.achievementId ?? null,
          checkInId: r.checkInId ?? null,
          specialAwardId: r.specialAwardId ?? null,
          purchaseId: r.purchaseId ?? null,
        })),
      )
      .returning({ id: pointTransactions.id });
    const delta = sql`(SELECT SUM(${pointTransactions.amount}) FROM ${pointTransactions} WHERE ${inArray(
      pointTransactions.id,
      inserted.map((r) => r.id),
    )})`;
    const [updated] = await tx
      .update(teams)
      .set({ pointBalance: sql`${teams.pointBalance} + ${delta}` })
      .where(and(eq(teams.id, teamId), sql`${teams.pointBalance} + ${delta} >= 0`))
      .returning({ balance: teams.pointBalance });
    if (!updated) throw new DomainError("CONFLICT", insufficientMessage);
    return { balance: updated.balance };
  } catch (e) {
    if (isBalanceCheck(e)) throw new DomainError("CONFLICT", insufficientMessage);
    throw e;
  }
}

export async function activePlayerCount(exec: Db | Tx, teamId: number): Promise<number> {
  return exec.$count(
    users,
    and(eq(users.teamId, teamId), eq(users.role, "player"), eq(users.isActive, true)),
  );
}

/**
 * Negative copies of the original rows of a check-in or a special award, plus the team those
 * rows belong to (null when there are none). Reversals must be posted to that team, which can
 * differ from the player's current team.
 */
export async function reversalRows(
  exec: Db | Tx,
  source: { checkInId: number } | { specialAwardId: number },
): Promise<{ teamId: number | null; rows: LedgerRow[] }> {
  const byCheckIn = "checkInId" in source;
  const where = byCheckIn
    ? and(eq(pointTransactions.checkInId, source.checkInId), eq(pointTransactions.kind, "checkin"))
    : and(
        eq(pointTransactions.specialAwardId, source.specialAwardId),
        eq(pointTransactions.kind, "special_award"),
      );
  const found = await exec
    .select({
      teamId: pointTransactions.teamId,
      amount: sql<string>`(-${pointTransactions.amount})::text`,
      achievementId: pointTransactions.achievementId,
      checkInId: pointTransactions.checkInId,
      specialAwardId: pointTransactions.specialAwardId,
    })
    .from(pointTransactions)
    .where(where)
    .orderBy(pointTransactions.id);
  const teamIds = new Set(found.map((r) => r.teamId));
  if (teamIds.size > 1) throw new Error("Ledger rows of one source span several teams");
  return {
    teamId: found[0]?.teamId ?? null,
    rows: found.map((r) => ({
      kind: byCheckIn ? "checkin_reversal" : "special_award_reversal",
      amount: r.amount,
      achievementId: r.achievementId ?? undefined,
      checkInId: r.checkInId ?? undefined,
      specialAwardId: r.specialAwardId ?? undefined,
    })),
  };
}
