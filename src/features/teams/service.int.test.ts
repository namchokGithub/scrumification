import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { ZodError } from "zod";
import { db } from "@/db/client";
import { teams, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import type { Actor } from "@/lib/permissions";
import { listTeams } from "./queries";
import { updateTeam } from "./service";

let admin: Actor, mentor: Actor, team9: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const sm = await u("demo-scrummaster"), m = await u("demo-mentor");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor = { id: m.id, role: "mentor", teamId: m.teamId };
  team9 = (await listTeams())[9].id;
});
const input = { name: " ทีมใหม่ ", color: "#AABBCC", imagePath: "/images/teams/cluster3.png" };

test("admin updates name, color (lowercased) and image", async () => {
  await updateTeam(admin, team9, input);
  expect(await db.query.teams.findFirst({ where: eq(teams.id, team9) })).toMatchObject({
    name: "ทีมใหม่", color: "#aabbcc", imagePath: "/images/teams/cluster3.png",
  });
});

test("non-admin is forbidden", async () => {
  await expect(updateTeam(mentor, team9, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("duplicate team name conflicts", async () => {
  await expect(updateTeam(admin, team9, { ...input, name: "มกุล 1" })).rejects.toMatchObject({
    code: "CONFLICT", message: "มีทีมชื่อนี้แล้ว",
  });
});

test("color must be hex and image must be one of the team images", async () => {
  await expect(updateTeam(admin, team9, { ...input, color: "red" })).rejects.toBeInstanceOf(ZodError);
  await expect(updateTeam(admin, team9, { ...input, imagePath: "/etc/passwd" })).rejects.toBeInstanceOf(ZodError);
  await expect(updateTeam(admin, team9, { ...input, name: "  " })).rejects.toBeInstanceOf(ZodError);
});

test("unknown team is NOT_FOUND", async () => {
  await expect(updateTeam(admin, 999999, input)).rejects.toMatchObject({ code: "NOT_FOUND", message: "ไม่พบทีม" });
});
