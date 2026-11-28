import { sql } from "drizzle-orm";
import type { Db, Tx } from "./client";

export async function truncateAll(db: Db | Tx): Promise<void> {
  const rows = await db.execute<{ tablename: string }>(
    sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
  );
  if (rows.length === 0) return;
  const tables = sql.join(
    rows.map((r) => sql`${sql.identifier("public")}.${sql.identifier(r.tablename)}`),
    sql`, `,
  );
  await db.execute(sql`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}
