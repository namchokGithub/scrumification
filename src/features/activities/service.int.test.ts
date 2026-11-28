import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { checkIns, users } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import type { Actor } from "@/lib/permissions";
import {
  createActivity,
  deleteActivity,
  listActivities,
  setActivityActive,
  updateActivity,
} from "./service";

let admin: Actor, mentor: Actor, playerId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const sm = await db.query.users.findFirst({ where: eq(users.username, "demo-scrummaster") });
  const m = await db.query.users.findFirst({ where: eq(users.username, "demo-mentor") });
  const p = await db.query.users.findFirst({ where: eq(users.username, "p0-1") });
  admin = { id: sm!.id, role: "scrum_master", teamId: null };
  mentor = { id: m!.id, role: "mentor", teamId: m!.teamId };
  playerId = p!.id;
});
const input = {
  name: "ทดสอบ",
  startDate: "2026-11-27",
  endDate: "2026-11-30",
  startTime: "09:00",
  endTime: "11:00",
};

test("non-admin cannot create, update, toggle, delete or list", async () => {
  await expect(createActivity(mentor, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
  const { id } = await createActivity(admin, input);
  await expect(updateActivity(mentor, id, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(setActivityActive(mentor, id, false)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteActivity(mentor, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(listActivities(mentor)).rejects.toMatchObject({ code: "FORBIDDEN" });
});
test("admin creates, updates and toggles", async () => {
  const { id } = await createActivity(admin, input);
  await updateActivity(admin, id, { ...input, name: "แก้แล้ว" });
  await setActivityActive(admin, id, false);
  expect((await listActivities(admin)).find((a) => a.id === id)).toMatchObject({
    name: "แก้แล้ว",
    startTime: "09:00:00",
    isActive: false,
  });
});
test("setActivityActive rejects non-boolean", async () => {
  const { id } = await createActivity(admin, input);
  await expect(
    setActivityActive(admin, id, "false" as unknown as boolean),
  ).rejects.toMatchObject({ code: "VALIDATION" });
});
test("delete unused activity works; used activity gives CONFLICT", async () => {
  const unused = await createActivity(admin, input);
  await deleteActivity(admin, unused.id);
  const used = await createActivity(admin, input);
  await db.insert(checkIns).values({
    activityId: used.id,
    userId: playerId,
    checkinDate: "2026-11-28",
    checkedInAt: new Date(),
    checkedInBy: admin.id,
  });
  await expect(deleteActivity(admin, used.id)).rejects.toMatchObject({
    code: "CONFLICT",
    message: "กิจกรรมนี้มีการเช็กอินแล้ว ให้ปิดใช้งานแทนการลบ",
  });
});
test("unknown id → NOT_FOUND", async () => {
  await expect(updateActivity(admin, 999999, input)).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(setActivityActive(admin, 999999, true)).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(deleteActivity(admin, 999999)).rejects.toMatchObject({ code: "NOT_FOUND" });
});
