import { sql } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";

/** Test helper: every team's point_balance must equal the sum of its ledger rows. */
export async function assertLedgerConsistent(exec: Db | Tx): Promise<void> {
  const rows = await exec.execute<{ name: string; balance: string; ledger: string }>(sql`
    SELECT t.name, t.point_balance AS balance, COALESCE(SUM(p.amount), 0)::numeric(12,4) AS ledger
    FROM teams t LEFT JOIN point_transactions p ON p.team_id = t.id
    GROUP BY t.id
    HAVING t.point_balance <> COALESCE(SUM(p.amount), 0)`);
  if (rows.length > 0) {
    throw new Error(
      `Ledger mismatch: ${rows.map((r) => `${r.name} balance=${r.balance} ledger=${r.ledger}`).join(", ")}`,
    );
  }
}
