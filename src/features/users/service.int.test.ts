import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { teams, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { backendPid, blockedByOrTimeout, gate } from "@/test/race";
import { verifyCredentials } from "@/features/auth/service";
import type { Actor } from "@/lib/permissions";
import { CsvImportError } from "@/lib/errors";
import { createUser, deleteUser, importUsersCsv, listUsers, setUserActive, updateUser } from "./service";

let admin: Actor, team0: number, protectedId: number, playerId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const sm = await db.query.users.findFirst({ where: eq(users.username, "demo-scrummaster") });
  // non-protected admin, used for self-targeting cases
  const [a2] = await db
    .insert(users)
    .values({ name: "แอดมิน", username: "admin2", passwordHash: "x", role: "administrator" })
    .returning();
  admin = { id: a2.id, role: "administrator", teamId: null };
  team0 = (await db.query.teams.findFirst({ where: eq(teams.displayOrder, 0) }))!.id;
  protectedId = sm!.id;
  playerId = (await db.query.users.findFirst({ where: eq(users.username, "p0-1") }))!.id;
});
const newUser = () => ({
  name: "ใหม่",
  username: "newbie",
  password: "password1",
  role: "player",
  teamId: team0,
  position: "",
});

test("non-admin cannot create", async () => {
  await expect(createUser({ id: playerId, role: "player", teamId: team0 }, newUser())).rejects.toMatchObject({ code: "FORBIDDEN" });
});
test("admin creates user with hashed password that can log in", async () => {
  await createUser(admin, newUser());
  expect(await verifyCredentials("newbie", "password1")).toMatchObject({ teamId: team0 });
});
test("duplicate username differing by case is rejected", async () => {
  await expect(createUser(admin, { ...newUser(), username: "P0-1" })).rejects.toMatchObject({ code: "CONFLICT" });
});
test("unknown team rejected", async () => {
  await expect(createUser(admin, { ...newUser(), teamId: 999999 })).rejects.toMatchObject({ code: "VALIDATION" });
});
test("protected account cannot be updated, deactivated or deleted", async () => {
  await expect(
    updateUser(admin, protectedId, { ...newUser(), username: "demo-scrummaster", role: "scrum_master", teamId: null }),
  ).rejects.toMatchObject({ code: "PROTECTED" });
  await expect(setUserActive(admin, protectedId, false)).rejects.toMatchObject({ code: "PROTECTED" });
  await expect(deleteUser(admin, protectedId)).rejects.toMatchObject({ code: "PROTECTED" });
});
test("admin cannot deactivate, delete or change role of self", async () => {
  await expect(setUserActive(admin, admin.id, false)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteUser(admin, admin.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    updateUser(admin, admin.id, { name: "แอดมิน", username: "admin2", password: "", role: "player", teamId: null, position: "" }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
});
test("admin can edit own name without changing role", async () => {
  await updateUser(admin, admin.id, { name: "ชื่อใหม่", username: "admin2", password: "", role: "administrator", teamId: null, position: "" });
  expect((await db.query.users.findFirst({ where: eq(users.id, admin.id) }))!.name).toBe("ชื่อใหม่");
});
test("update to existing username of another user conflicts", async () => {
  await expect(
    updateUser(admin, playerId, { name: "x", username: "p0-2", password: "", role: "player", teamId: team0, position: "" }),
  ).rejects.toMatchObject({ code: "CONFLICT" });
});
test("update without password keeps old password", async () => {
  await updateUser(admin, playerId, { name: "เปลี่ยนชื่อ", username: "p0-1", password: "", role: "player", teamId: team0, position: "" });
  expect(await verifyCredentials("p0-1", "demo1234")).toMatchObject({ name: "เปลี่ยนชื่อ" });
});
test("update with password changes it", async () => {
  await updateUser(admin, playerId, { name: "x", username: "p0-1", password: "newpass99", role: "player", teamId: team0, position: "" });
  expect(await verifyCredentials("p0-1", "newpass99")).not.toBeNull();
});
test("update missing user is NOT_FOUND", async () => {
  await expect(updateUser(admin, 999999, newUser())).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(setUserActive(admin, 999999, false)).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(deleteUser(admin, 999999)).rejects.toMatchObject({ code: "NOT_FOUND" });
});
test("deactivated user cannot log in", async () => {
  await setUserActive(admin, playerId, false);
  expect(await verifyCredentials("p0-1", "demo1234")).toBeNull();
});
test("delete removes unreferenced user", async () => {
  // teams 5-9 have no seeded check-in history
  const unreferenced = (await db.query.users.findFirst({ where: eq(users.username, "p5-1") }))!.id;
  await deleteUser(admin, unreferenced);
  expect(await db.$count(users, eq(users.id, unreferenced))).toBe(0);
});
test("delete of user with check-in history gives CONFLICT", async () => {
  await expect(deleteUser(admin, playerId)).rejects.toMatchObject({
    code: "CONFLICT",
    message: "ผู้ใช้นี้มีประวัติในระบบ ให้ปิดใช้งานแทนการลบ",
  });
  expect(await db.$count(users, eq(users.id, playerId))).toBe(1);
});
test("listUsers requires admin and returns team names", async () => {
  await expect(listUsers({ id: playerId, role: "player", teamId: team0 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  const list = await listUsers(admin);
  expect(list.find((u) => u.username === "p0-1")).toMatchObject({ teamName: "มกุล 0" });
  expect(list[list.length - 1].teamId).toBeNull();
});

test("non-boolean isActive is rejected and does not deactivate self", async () => {
  await expect(setUserActive(admin, admin.id, "false" as unknown as boolean)).rejects.toMatchObject({
    code: "VALIDATION",
  });
  const row = await db.query.users.findFirst({ where: eq(users.id, admin.id) });
  expect(row!.isActive).toBe(true);
});
test("mentor and product_owner cannot update, deactivate or delete", async () => {
  const mentor = await db.query.users.findFirst({ where: eq(users.username, "demo-mentor") });
  const po = await db.query.users.findFirst({ where: eq(users.username, "demo-po") });
  const actors: Actor[] = [
    { id: mentor!.id, role: "mentor", teamId: mentor!.teamId },
    { id: po!.id, role: "product_owner", teamId: null },
  ];
  for (const a of actors) {
    await expect(updateUser(a, playerId, newUser())).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(setUserActive(a, playerId, false)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(deleteUser(a, playerId)).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});
test("setUserActive on protected account rejected even when activating", async () => {
  await expect(setUserActive(admin, protectedId, true)).rejects.toMatchObject({ code: "PROTECTED" });
});

test("CSV import is admin-only", async () => {
  await expect(
    importUsersCsv({ id: playerId, role: "player", teamId: team0 }, "a,newuser1,password1\n"),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("CSV import creates players who can log in", async () => {
  const csv = "name,username,password,code,team\nนำเข้า หนึ่ง,import-one,password1,ประธานมกุล,0\nนำเข้า สอง,import-two,password2\n";
  expect(await importUsersCsv(admin, csv)).toEqual({ created: 2 });
  expect(await verifyCredentials("import-one", "password1")).toMatchObject({ role: "player", teamId: team0 });
  expect(await verifyCredentials("import-two", "password2")).toMatchObject({ teamId: null });
});

test("CSV import is all-or-nothing when a username already exists", async () => {
  const before = await db.$count(users);
  const csv = "name,username,password\nใหม่,import-new,password1\nซ้ำ,P0-1,password1\n";
  await expect(importUsersCsv(admin, csv)).rejects.toMatchObject({
    code: "VALIDATION",
    errors: [{ row: 3, message: "ชื่อผู้ใช้ p0-1 มีอยู่ในระบบแล้ว" }],
  });
  expect(await db.$count(users)).toBe(before);
});

test("CSV import rejects parse errors and oversized files", async () => {
  await expect(importUsersCsv(admin, "a,ab,password1\n")).rejects.toBeInstanceOf(CsvImportError);
  await expect(importUsersCsv(admin, "x".repeat(200_001))).rejects.toMatchObject({
    errors: [{ row: 0, message: "ไฟล์ใหญ่เกินไป (สูงสุด 200 KB)" }],
  });
});

test("moving a player locks teams before the player, like check-ins (no deadlock)", async () => {
  const team1 = (await db.query.teams.findFirst({ where: eq(teams.displayOrder, 1) }))!.id;
  const p = (await db.query.users.findFirst({ where: eq(users.id, playerId) }))!;
  const locked = gate(), next = gate();
  let pid = 0;
  // Same order as toggleCheckIn: teams FOR UPDATE, then the player FOR SHARE.
  const checkingIn = db.transaction(async (tx) => {
    for (const id of [team0, team1].sort((a, b) => a - b)) {
      await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, id)).for("update");
    }
    pid = await backendPid(tx);
    locked.open();
    await next.wait;
    await tx.select({ id: users.id }).from(users).where(eq(users.id, playerId)).for("share");
  });
  await locked.wait;
  const moving = updateUser(admin, playerId, {
    name: p.name, username: p.username, password: "", role: "player", teamId: team1, position: p.position ?? "",
  });
  moving.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  next.open();
  await expect(checkingIn).resolves.toBeUndefined();
  await expect(moving).resolves.toBeUndefined();
  expect((await db.query.users.findFirst({ where: eq(users.id, playerId) }))!.teamId).toBe(team1);
});

test("listUsers filters by name/username, team, role and status (filters from the URL are untrusted)", async () => {
  const names = async (f: Record<string, unknown>) => (await listUsers(admin, f)).map((u) => u.username);
  expect(await names({ q: "p0-" })).toEqual(["p0-1", "p0-2", "p0-3", "p0-4"]);
  expect(await names({ q: "ศรีสุข" })).toContain("p0-1"); // by name
  expect(await names({ q: "%" })).toEqual([]); // LIKE wildcards are literal
  const team1 = await names({ team: String((await db.query.teams.findFirst({ where: eq(teams.displayOrder, 1) }))!.id) });
  expect(team1.length).toBeGreaterThan(0);
  expect(team1.every((u) => u === "mentor1" || u.startsWith("p1-"))).toBe(true);
  expect(await names({ team: "none" })).toEqual(expect.arrayContaining(["demo-po", "demo-scrummaster", "admin2"]));
  expect(await names({ role: "mentor", team: String(team0) })).toEqual(["demo-mentor", "mentor0"]);
  await setUserActive(admin, playerId, false);
  expect(await names({ status: "inactive" })).toEqual(["p0-1"]);
  // Garbage is ignored rather than failing the page.
  expect((await listUsers(admin, { team: "99999999999", role: "boss", status: "x", q: "a".repeat(500) })).length).toBeGreaterThan(0);
});
