import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import { individualAwards } from "@/db/schema";
import { backendPid, blockedByOrTimeout, gate } from "@/test/race";
import type { Actor } from "@/lib/permissions";
import {
  createIndividualAward,
  deleteIndividualAward,
  grantIndividualAward,
  listActivePlayers,
  listIndividualAwards,
  listIndividualGrants,
  revokeIndividualGrant,
  updateIndividualAward,
} from "./service";

let admin: Actor, mentor: Actor, p01: number, p02: number, mentor0Id: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const sm = await u("demo-scrummaster"), m = await u("demo-mentor");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor = { id: m.id, role: "mentor", teamId: m.teamId };
  p01 = (await u("p0-1")).id;
  p02 = (await u("p0-2")).id;
  mentor0Id = (await u("mentor0")).id;
});
const input = { name: "นักคิด", detail: "" };

test("non-admin is forbidden everywhere", async () => {
  const { id } = await createIndividualAward(admin, input);
  await expect(listIndividualAwards(mentor)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(createIndividualAward(mentor, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(updateIndividualAward(mentor, id, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteIndividualAward(mentor, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(grantIndividualAward(mentor, { individualAwardId: id, userId: p02 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(listActivePlayers(mentor)).rejects.toMatchObject({ code: "FORBIDDEN" });
  const g = await grantIndividualAward(admin, { individualAwardId: id, userId: p02 });
  await expect(revokeIndividualGrant(mentor, g.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("create, update, list with grant count", async () => {
  const { id } = await createIndividualAward(admin, input);
  await updateIndividualAward(admin, id, { name: "นักคิดสร้างสรรค์", detail: "คิดนอกกรอบ" });
  await grantIndividualAward(admin, { individualAwardId: String(id), userId: String(p02) });
  expect((await listIndividualAwards(admin)).find((a) => a.id === id)).toMatchObject({
    name: "นักคิดสร้างสรรค์", detail: "คิดนอกกรอบ", grantCount: 1,
  });
  await expect(updateIndividualAward(admin, 999999, input)).rejects.toMatchObject({ code: "NOT_FOUND", message: "ไม่พบรางวัล" });
});

test("a player gets an award once; non-players and inactive players can't receive it", async () => {
  const { id } = await createIndividualAward(admin, input);
  await grantIndividualAward(admin, { individualAwardId: id, userId: p02 });
  await expect(grantIndividualAward(admin, { individualAwardId: id, userId: p02 })).rejects.toMatchObject({
    code: "CONFLICT", message: "ผู้เล่นคนนี้ได้รับรางวัลนี้แล้ว",
  });
  await expect(grantIndividualAward(admin, { individualAwardId: id, userId: mentor0Id })).rejects.toMatchObject({
    code: "VALIDATION", message: "มอบรางวัลรายบุคคลได้เฉพาะผู้เล่นที่ใช้งานอยู่",
  });
  await db.update(users).set({ isActive: false }).where(eq(users.id, p01));
  await expect(grantIndividualAward(admin, { individualAwardId: id, userId: p01 })).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(grantIndividualAward(admin, { individualAwardId: 999999, userId: p02 })).rejects.toMatchObject({
    code: "VALIDATION", message: "ไม่พบรางวัลที่เลือก",
  });
  await expect(grantIndividualAward(admin, { individualAwardId: id, userId: 999999 })).rejects.toMatchObject({
    code: "VALIDATION", message: "ไม่พบผู้ใช้ที่เลือก",
  });
});

test("a granted award can't be deleted until its grants are revoked", async () => {
  const { id } = await createIndividualAward(admin, input);
  const g = await grantIndividualAward(admin, { individualAwardId: id, userId: p02 });
  await expect(deleteIndividualAward(admin, id)).rejects.toMatchObject({
    code: "CONFLICT", message: "รางวัลนี้มอบให้ผู้ใช้แล้ว ถอนการมอบก่อนจึงลบได้",
  });
  await revokeIndividualGrant(admin, g.id);
  await expect(revokeIndividualGrant(admin, g.id)).rejects.toMatchObject({ code: "NOT_FOUND", message: "ไม่พบการมอบรางวัล" });
  await deleteIndividualAward(admin, id);
  await expect(deleteIndividualAward(admin, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
});

test("grants list shows award, player and team", async () => {
  const { id } = await createIndividualAward(admin, input);
  await grantIndividualAward(admin, { individualAwardId: id, userId: p02 });
  const player = (await db.query.users.findFirst({ where: eq(users.id, p02) }))!;
  expect((await listIndividualGrants()).find((g) => g.awardName === "นักคิด")).toMatchObject({
    userName: player.name, teamName: "มกุล 0",
  });
});

test("active players list is labelled with team", async () => {
  const list = await listActivePlayers(admin);
  expect(list.find((p) => p.id === p02)).toMatchObject({ teamName: "มกุล 0" });
  expect(list.some((p) => p.id === mentor0Id)).toBe(false);
});

test("individual award names are unique", async () => {
  await createIndividualAward(admin, { name: "ซ้ำกัน", detail: "" });
  await expect(createIndividualAward(admin, { name: "ซ้ำกัน", detail: "" })).rejects.toMatchObject({
    code: "CONFLICT", message: "มีรางวัลชื่อนี้แล้ว",
  });
  const { id } = await createIndividualAward(admin, { name: "อีกอัน", detail: "" });
  await expect(updateIndividualAward(admin, id, { name: "ซ้ำกัน", detail: "" })).rejects.toMatchObject({ code: "CONFLICT" });
});

test("D4: granting an award that is being deleted says it's gone", async () => {
  const { id } = await createIndividualAward(admin, input);
  const locked = gate(), commit = gate();
  let pid = 0;
  const deleting = db.transaction(async (tx) => {
    await tx.delete(individualAwards).where(eq(individualAwards.id, id));
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  const granting = grantIndividualAward(admin, { individualAwardId: id, userId: p01 });
  granting.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  commit.open();
  await deleting;
  await expect(granting).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบรางวัลหรือผู้เล่นที่เลือก อาจถูกลบไปแล้ว" });
});

test("D-m2: granting waits for an in-flight deactivation of the player, then refuses", async () => {
  const { id } = await createIndividualAward(admin, input);
  const locked = gate(), commit = gate();
  let pid = 0;
  const deactivating = db.transaction(async (tx) => {
    await tx.update(users).set({ isActive: false }).where(eq(users.id, p01));
    pid = await backendPid(tx);
    locked.open();
    await commit.wait;
  });
  await locked.wait;
  const granting = grantIndividualAward(admin, { individualAwardId: id, userId: p01 });
  granting.catch(() => {}); // handled by the expect below
  await blockedByOrTimeout(pid);
  commit.open();
  await deactivating;
  await expect(granting).rejects.toMatchObject({
    code: "VALIDATION",
    message: "มอบรางวัลรายบุคคลได้เฉพาะผู้เล่นที่ใช้งานอยู่",
  });
  expect(await listIndividualGrants().then((g) => g.filter((x) => x.awardName === input.name))).toHaveLength(0);
});
