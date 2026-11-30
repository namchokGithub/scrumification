import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { users, works } from "@/db/schema";
import { resetDemo } from "@/db/seed";
import type { Actor } from "@/lib/permissions";
import { createWork, deleteWork, listWorks, updateWork } from "./service";

let admin: Actor, mentor: Actor, po: Actor;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const a = (x: Awaited<ReturnType<typeof u>>): Actor => ({ id: x.id, role: x.role, teamId: x.teamId });
  admin = a(await u("demo-scrummaster"));
  mentor = a(await u("demo-mentor"));
  po = a(await u("demo-po"));
});

test("seed has the sample works", async () => {
  expect((await listWorks(admin)).map((w) => w.name)).toContain("ระบบทำข้อสอบออนไลน์");
  expect(await db.$count(works)).toBe(4);
});

test("non-admins are forbidden everywhere", async () => {
  const { id } = await createWork(admin, { name: "งานทดสอบ" });
  for (const actor of [mentor, po]) {
    await expect(listWorks(actor)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(createWork(actor, { name: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(updateWork(actor, id, { name: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(deleteWork(actor, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});

test("admin creates, renames and deletes; unknown id is NOT_FOUND", async () => {
  const { id } = await createWork(admin, { name: " งานใหม่ " });
  await updateWork(admin, id, { name: "งานใหม่ แก้แล้ว" });
  expect((await listWorks(admin)).find((w) => w.id === id)).toEqual({ id, name: "งานใหม่ แก้แล้ว" });
  await deleteWork(admin, id);
  await expect(deleteWork(admin, id)).rejects.toMatchObject({ code: "NOT_FOUND", message: "ไม่พบงาน" });
  await expect(updateWork(admin, id, { name: "x" })).rejects.toMatchObject({ code: "NOT_FOUND" });
});
