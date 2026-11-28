import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { truncateAll } from "@/db/reset";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import { loadActiveUser, verifyCredentials } from "./service";

beforeEach(() => truncateAll(db));

async function mkUser(over: Partial<typeof users.$inferInsert> = {}) {
  const [u] = await db
    .insert(users)
    .values({
      name: "ผู้ทดสอบ",
      username: "tester",
      passwordHash: await hashPassword("demo1234"),
      role: "player",
      ...over,
    })
    .returning();
  return u;
}

test("valid credentials return the user", async () => {
  const u = await mkUser();
  expect(await verifyCredentials("tester", "demo1234")).toMatchObject({
    id: u.id,
    role: "player",
    teamId: null,
  });
});

test("username is matched case-insensitively with trimming", async () => {
  await mkUser();
  expect(await verifyCredentials("  TESTER ", "demo1234")).not.toBeNull();
});

test("wrong password returns null", async () => {
  await mkUser();
  expect(await verifyCredentials("tester", "nope")).toBeNull();
});

test("unknown username returns null", async () => {
  expect(await verifyCredentials("ghost", "demo1234")).toBeNull();
});

test("inactive user cannot log in", async () => {
  await mkUser({ isActive: false });
  expect(await verifyCredentials("tester", "demo1234")).toBeNull();
});

test("loadActiveUser returns null after deactivation", async () => {
  const u = await mkUser();
  expect(await loadActiveUser(u.id)).not.toBeNull();
  await db.update(users).set({ isActive: false }).where(eq(users.id, u.id));
  expect(await loadActiveUser(u.id)).toBeNull();
});
