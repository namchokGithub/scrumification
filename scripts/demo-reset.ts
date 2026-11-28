try {
  process.loadEnvFile();
} catch {
  // no .env file: rely on the real environment
}

async function main() {
  let closeDb: (() => Promise<void>) | undefined;
  try {
    const client = await import("@/db/client");
    const { db } = client;
    closeDb = client.closeDb;
    const { resetDemo } = await import("@/db/seed");
    const { teams, users } = await import("@/db/schema");
    const target = new URL(process.env.DATABASE_URL ?? "");
    console.log(`Resetting demo data on ${target.host}${target.pathname}`);
    await resetDemo(db, process.env);
    console.log(
      `Demo reset done: ${await db.$count(teams)} teams, ${await db.$count(users)} users`,
    );
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await closeDb?.();
  }
}

void main();
