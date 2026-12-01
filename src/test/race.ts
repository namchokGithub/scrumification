import { sql } from "drizzle-orm";
import { db, type Tx } from "@/db/client";

/** A promise to park a transaction on, plus the function that lets it continue. */
export function gate(): { wait: Promise<void>; open: () => void } {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

/** The Postgres backend pid running `tx`, so a test can wait for sessions blocked on it. */
export async function backendPid(tx: Tx): Promise<number> {
  const [{ pid }] = await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
  return pid;
}

/**
 * Resolves once some session is blocked by backend `pid`, or after `timeoutMs`
 * (so a test without the lock fails on its assertion instead of hanging).
 */
export async function blockedByOrTimeout(pid: number, timeoutMs = 2000): Promise<void> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const [{ n }] = await db.execute<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM pg_stat_activity WHERE ${pid}::int = ANY(pg_blocking_pids(pid))`,
    );
    if (n > 0) return;
    await new Promise((r) => setTimeout(r, 20));
  }
}
