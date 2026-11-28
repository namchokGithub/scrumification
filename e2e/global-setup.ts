import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

export default async function globalSetup() {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("E2E_DATABASE_URL is required for e2e tests");
  // resetDemo truncates everything: never let it run against the dev or integration DB.
  if (url === process.env.DATABASE_URL || url === process.env.TEST_DATABASE_URL) {
    throw new Error("E2E_DATABASE_URL must differ from DATABASE_URL and TEST_DATABASE_URL");
  }

  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  } finally {
    await client.end();
  }

  // @/db/client reads DATABASE_URL at import time, so point it at the e2e DB first.
  process.env.DATABASE_URL = url;
  const { db, closeDb } = await import("@/db/client");
  const { resetDemo } = await import("@/db/seed");
  try {
    await resetDemo(db, { DEMO_RESET: "true" });
  } finally {
    await closeDb();
  }
}
