import { eq, like } from "drizzle-orm";
import { expect, test } from "vitest";
import { db } from "@/db/client";
import { truncateAll } from "@/db/reset";
import { teams, users } from "@/db/schema";
import { verifyCredentials } from "@/features/auth/service";
import { resetDemo } from "./index";

test("refuses without DEMO_RESET=true and touches nothing", async () => {
  await truncateAll(db);
  await db.insert(teams).values({ name: "keep", displayOrder: 99, color: "#000", imagePath: "/x.png" });
  await expect(resetDemo(db, {})).rejects.toThrow("Refusing to reset: set DEMO_RESET=true");
  await expect(resetDemo(db, { DEMO_RESET: "1" })).rejects.toThrow();
  expect(await db.$count(teams)).toBe(1);
});

test("seeds 10 teams, players, mentors and protected demo accounts", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  expect(await db.$count(teams)).toBe(10);
  expect(await db.$count(users, eq(users.role, "mentor"))).toBe(11); // 10 + demo-mentor
  const demo = await db.select().from(users).where(like(users.username, "demo-%"));
  expect(demo).toHaveLength(4);
  expect(demo.every((u) => u.isProtected)).toBe(true);
  expect(await db.$count(users, eq(users.isProtected, true))).toBe(4);
});

test("demo accounts can log in with demo1234", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  for (const username of ["demo-player", "demo-mentor", "demo-po", "demo-scrummaster"]) {
    expect(await verifyCredentials(username, "demo1234")).not.toBeNull();
  }
});

test("reset is repeatable", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  await resetDemo(db, { DEMO_RESET: "true" });
  expect(await db.$count(teams)).toBe(10);
});
