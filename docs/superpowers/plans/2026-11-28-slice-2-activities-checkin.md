# Slice 2 — กิจกรรม + เช็กอิน Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** admin จัดการกิจกรรมได้ (สร้าง แก้ไข เปิด/ปิด ลบ) พี่เลี้ยงเช็กอินหรือยกเลิกให้ผู้เล่นในทีมตัวเองได้เฉพาะวันนี้และในช่วงเวลาของกิจกรรม admin เลือกวันที่ในช่วงกิจกรรมได้ ทุก role ดูสถานะเช็กอินของทุกทีมได้ slice นี้ยังไม่เขียนแต้ม

**Architecture:** ใช้รูปแบบเดียวกับ slice 1 คือ service รับ `actor` และตรวจสิทธิ์เอง ส่วน Server Action แค่ดึงผู้ใช้ → validate ทุก argument ด้วย zod → เรียก service เวลาทั้งหมดคิดตาม `Asia/Bangkok` ผ่าน helper ใน `src/lib/time.ts` (ใช้ `Intl` ไม่เพิ่ม library) service ที่ขึ้นกับเวลารับ `opts.now` เพื่อให้ test กำหนดเวลาได้ และรับ `opts.db` เพื่อให้ seed เรียกได้ภายใน transaction เดียวกัน การเช็กอินจะ lock แถวทีม (`SELECT ... FOR UPDATE`) ก่อนเสมอ เพื่อให้ slice 3 เติมการเขียน ledger ได้โดยไม่ต้องเปลี่ยนโครง

**Tech Stack:** เหมือน slice 1 (Next.js 16.4, Drizzle 0.45 + postgres-js, zod 4, Vitest, Playwright, shadcn/ui) ไม่มี dependency ใหม่

**Spec:** `docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md` (หัวข้อ 5 Concurrency, 6.2, 7, 8, 9, 10, 11)

## Global Constraints

- ทำต่อบน branch ปัจจุบัน `main`
- **ห้าม commit, staging หรือเปลี่ยน branch** (เจ้าของโปรเจกต์ commit เอง) ข้ามทุกขั้น Commit
- ไม่มี dependency ใหม่ (ห้ามเพิ่ม date library ใช้ `Intl.DateTimeFormat` เท่านั้น)
- `service.ts`, `queries.ts` และไฟล์ใน `src/db/` ห้าม import จาก `next/*` หรือ `next-auth`
- **ทุกหน้าเรียก `requireUser()` หรือ `requireAdmin()` เอง** (ไม่พึ่ง layout) และ**ทุก Server Action validate ทุก argument ด้วย zod** รวม id ที่ bind มาและ boolean
- service ตรวจสิทธิ์เองทุกฟังก์ชันที่เขียนข้อมูล ข้อความ error ภาษาไทยผ่าน `DomainError`
- drizzle ห่อ pg error ไว้ใน `.cause` ให้อ่าน code ด้วย `err.cause?.code ?? err.code`
- Timezone ของเกม `Asia/Bangkok` วันที่เก็บเป็น `date` (string `YYYY-MM-DD`) เวลาเก็บเป็น `time` (string `HH:MM:SS`)
- FK ทุกตัว `ON DELETE RESTRICT`
- UI ภาษาไทยอย่างเดียว ข้อความตามที่ plan กำหนดให้ใช้ตรงตัว
- ข้อมูล seed เป็นข้อมูลสมมติเท่านั้น
- ห้ามแก้ `legacy/`

## Review Focus

1. **ข้ามเที่ยงคืนตามเวลาไทย** เวลา UTC 17:00 ขึ้นไปคือวันถัดไปในไทย → "วันนี้" ต้องคิดตาม Bangkok ไม่ใช่ UTC หรือเวลาเครื่อง (test ใน Task 1 และ Task 4)
2. **กดเช็กอินซ้ำพร้อมกัน** (กดสองครั้งเร็วๆ หรือพี่เลี้ยงกับ admin กดพร้อมกัน) → ต้องไม่ error และไม่เกิดเช็กอินที่ active ซ้อนกัน (test ใน Task 4)
3. **คนที่ไม่ใช่ผู้เล่นถูกเช็กอิน** (พี่เลี้ยง, PO, ผู้ใช้ที่ถูกปิดใช้งาน, ผู้เล่นที่ไม่มีทีม) → ต้องถูกปฏิเสธ (test ใน Task 4)
4. **ผู้เล่นหรือพี่เลี้ยงส่ง `date` เองผ่าน action** เพื่อเช็กอินย้อนหลัง → ต้องถูกปฏิเสธ (test ใน Task 4)
5. **ลบกิจกรรมที่มีการเช็กอินแล้ว** → ต้องได้ข้อความให้ปิดใช้งานแทน ไม่ใช่ error 500 (test ใน Task 3)

---

## File Structure

```
src/lib/time.ts                         bangkokDate, bangkokTime, addDays, GAME_TIMEZONE
src/lib/time.test.ts
src/lib/permissions.ts                  (แก้) เพิ่ม canCheckIn
src/lib/run-action.ts                   runAction: ดึงผู้ใช้ + try/catch + revalidatePath (ใช้ร่วมทุก action)
src/db/schema.ts                        (แก้) activities, checkIns
src/db/schema.int.test.ts               (แก้) test CHECK / partial unique
drizzle/0001_*.sql                      migration ใหม่
src/features/activities/schema.ts       zod: activityInputSchema
src/features/activities/schema.test.ts
src/features/activities/service.ts      listActivities, createActivity, updateActivity, setActivityActive, deleteActivity
src/features/activities/service.int.test.ts
src/features/activities/checkin.ts      toggleCheckIn
src/features/activities/checkin.int.test.ts
src/features/activities/queries.ts      listActivitiesOn, listCheckIns
src/features/activities/queries.int.test.ts
src/db/seed/index.ts, data.ts           (แก้) กิจกรรมและประวัติเช็กอิน
src/db/seed/seed.int.test.ts            (แก้)
src/app/(app)/admin/users/actions.ts    (แก้) ใช้ runAction
src/app/(app)/admin/activities/         page.tsx, activity-form.tsx, activity-row-actions.tsx, add-activity-button.tsx, actions.ts
src/app/(app)/check-in/                 page.tsx, check-in-button.tsx, actions.ts
src/app/(app)/teams/page.tsx            รายชื่อทีมทั้งหมด
src/app/(app)/page.tsx                  (แก้) กิจกรรมวันนี้
src/components/app-shell.tsx            (แก้) เมนู
e2e/activities.spec.ts, e2e/check-in.spec.ts
```

---

### Task 1: Time helpers และสิทธิ์เช็กอิน

**Files:**

- Create: `src/lib/time.ts`, `src/lib/time.test.ts`
- Modify: `src/lib/permissions.ts`, `src/lib/permissions.test.ts`

**Interfaces:**

- Produces:
  - `GAME_TIMEZONE = "Asia/Bangkok"`
  - `bangkokDate(now: Date): string` → `"YYYY-MM-DD"` ตามเวลา Bangkok (`Intl.DateTimeFormat("en-CA", { timeZone, year, month, day })`)
  - `bangkokTime(now: Date): string` → `"HH:MM:SS"` แบบ 24 ชั่วโมง (`hourCycle: "h23"`)
  - `addDays(date: string, days: number): string` คำนวณจาก string วันที่ (ผ่าน `Date.UTC`) ไม่ขึ้นกับ timezone ของเครื่อง
  - `canCheckIn(actor: Actor, teamId: number): boolean` → admin = true, mentor ที่ `teamId` ตรง = true, อื่นๆ (รวม player และ product_owner) = false

- [ ] **Step 1: เขียน unit test ที่ล้มก่อน**

```ts
// time.test.ts
test("bangkokDate rolls over at 17:00 UTC", () => {
  expect(bangkokDate(new Date("2026-11-28T16:59:59Z"))).toBe("2026-11-28");
  expect(bangkokDate(new Date("2026-11-28T17:00:00Z"))).toBe("2026-11-29");
});
test("bangkokTime is 24h Bangkok time", () => {
  expect(bangkokTime(new Date("2026-11-28T17:30:05Z"))).toBe("00:30:05");
  expect(bangkokTime(new Date("2026-11-28T06:00:00Z"))).toBe("13:00:00");
});
test("addDays crosses month and year", () => {
  expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
});

// permissions.test.ts (เพิ่ม)
test.each([
  ["scrum_master", null, 5, true],
  ["administrator", null, 5, true],
  ["mentor", 5, 5, true],
  ["mentor", 4, 5, false],
  ["player", 5, 5, false],
  ["product_owner", null, 5, false],
] as const)(
  "canCheckIn(%s team %s → %s) = %s",
  (role, own, target, expected) => {
    expect(canCheckIn({ id: 1, role, teamId: own }, target)).toBe(expected);
  },
);
```

- [ ] **Step 2: รันให้ล้ม** Run: `pnpm test` Expected: FAIL (module / export not found)
- [ ] **Step 3: Implement ตาม Interfaces**
- [ ] **Step 4: รันให้ผ่าน** Run: `pnpm test` Expected: all passed

---

### Task 2: Schema กิจกรรมและเช็กอิน

**Files:**

- Modify: `src/db/schema.ts`, `src/db/schema.int.test.ts`
- Create: `drizzle/0001_*.sql` (ผ่าน `pnpm db:generate`)

**Interfaces:**

- Produces (จาก `@/db/schema`):
  - `activities`: `id` identity, `name` text not null, `startDate` `date("start_date", { mode: "string" })` not null, `endDate` date not null, `startTime` `time("start_time")` not null, `endTime` time not null, `isActive` boolean not null default true, `createdAt`, `updatedAt` timestamptz default now
    - `CHECK activities_range`: `start_date <= end_date AND start_time < end_time`
  - `checkIns` (ตาราง `check_ins`): `id` identity, `activityId` FK → activities, `userId` FK → users, `checkinDate` `date("checkin_date", { mode: "string" })` not null, `checkedInAt` timestamptz not null, `checkedInBy` FK → users not null, `cancelledAt` timestamptz null, `cancelledBy` FK → users null (FK ทุกตัว `onDelete: "restrict"`)
    - partial unique index `check_ins_one_active` บน `(activity_id, user_id, checkin_date)` `WHERE cancelled_at IS NULL`
    - index `check_ins_activity_date_idx` บน `(activity_id, checkin_date)`

- [ ] **Step 1: เพิ่ม test ที่ล้มก่อนใน `schema.int.test.ts`** (ใช้ helper `pgError` ที่มีอยู่แล้วในไฟล์)

```ts
async function activity(over: Partial<typeof activities.$inferInsert> = {}) {
  const [a] = await db
    .insert(activities)
    .values({
      name: "กิจกรรม",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "09:00:00",
      endTime: "11:00:00",
      ...over,
    })
    .returning();
  return a;
}
test("activity end_date before start_date violates activities_range", async () => {
  await expect(
    activity({ startDate: "2026-11-30", endDate: "2026-11-27" }),
  ).rejects.toMatchObject(pgError(/activities_range/));
});
test("activity end_time not after start_time violates activities_range", async () => {
  await expect(
    activity({ startTime: "11:00:00", endTime: "11:00:00" }),
  ).rejects.toMatchObject(pgError(/activities_range/));
});
test("only one active check-in per activity/user/day, cancelled ones don't count", async () => {
  const t = await team();
  const [u] = await db
    .insert(users)
    .values({ ...base, username: "cp", role: "player", teamId: t.id })
    .returning();
  const a = await activity();
  const row = {
    activityId: a.id,
    userId: u.id,
    checkinDate: "2026-11-28",
    checkedInAt: new Date(),
    checkedInBy: u.id,
  };
  const [first] = await db.insert(checkIns).values(row).returning();
  await expect(db.insert(checkIns).values(row)).rejects.toMatchObject(
    pgError(/check_ins_one_active/),
  );
  await db
    .update(checkIns)
    .set({ cancelledAt: new Date(), cancelledBy: u.id })
    .where(eq(checkIns.id, first.id));
  await expect(db.insert(checkIns).values(row)).resolves.toBeDefined();
});
```

- [ ] **Step 2: รันให้ล้ม** Run: `pnpm test:int` Expected: FAIL (`activities` ไม่มี)
- [ ] **Step 3: เขียน schema แล้ว generate และ migrate DB dev**

Run: `pnpm db:generate && pnpm db:migrate` → Expected: มี `drizzle/0001_*.sql` ที่มี `CREATE TABLE "activities"`, `"check_ins"`, CHECK และ unique index แบบมี `WHERE`

- [ ] **Step 4: รันให้ผ่าน** Run: `pnpm test:int` Expected: all passed (integration setup migrate DB test เอง)

---

### Task 3: Service จัดการกิจกรรม (admin)

**Files:**

- Create: `src/features/activities/schema.ts`, `src/features/activities/schema.test.ts`, `src/features/activities/service.ts`, `src/features/activities/service.int.test.ts`

**Interfaces:**

- Consumes: `db`, `activities`, `checkIns`, `assertAdmin`, `DomainError`, `Actor`
- Produces:
  - `activityInputSchema` (zod):
    - `name` trim, 1–200 ตัว ("กรุณากรอกชื่อกิจกรรม")
    - `startDate` และ `endDate` ต้องเป็น `YYYY-MM-DD` ที่เป็นวันที่จริง ("วันที่ไม่ถูกต้อง") เช่น `2026-02-30` ต้องถูกปฏิเสธ
    - `startTime` และ `endTime` รับ `HH:MM` หรือ `HH:MM:SS` แล้ว normalize เป็น `HH:MM:SS` ("เวลาไม่ถูกต้อง")
    - refine: `startDate <= endDate` ("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม" ที่ `endDate`) และ `startTime < endTime` ("เวลาสิ้นสุดต้องหลังเวลาเริ่ม" ที่ `endTime`)
  - `type ActivityRow = { id; name; startDate: string; endDate: string; startTime: string; endTime: string; isActive: boolean }`
  - `listActivities(actor: Actor): Promise<ActivityRow[]>` admin เท่านั้น เรียง `startDate desc`, `startTime asc`, `id asc`
  - `createActivity(actor, input: unknown): Promise<{ id: number }>`
  - `updateActivity(actor, id: number, input: unknown): Promise<void>` (ตั้ง `updatedAt`) ภายหลังการแก้ช่วงวันที่ไม่กระทบเช็กอินที่มีอยู่
  - `setActivityActive(actor, id: number, isActive: boolean): Promise<void>` ถ้า `typeof isActive !== "boolean"` → `DomainError("VALIDATION", "ข้อมูลไม่ถูกต้อง")`
  - `deleteActivity(actor, id: number): Promise<void>` ถ้าชน FK (`23503`) → `DomainError("CONFLICT", "กิจกรรมนี้มีการเช็กอินแล้ว ให้ปิดใช้งานแทนการลบ")`
  - ไม่พบ → `DomainError("NOT_FOUND", "ไม่พบกิจกรรม")` ลำดับการตรวจ: `assertAdmin` → validate → load (NOT_FOUND) → เขียน

- [ ] **Step 1: เขียน unit test ของ schema ที่ล้มก่อน**

```ts
const valid = {
  name: " Daily Scrum ",
  startDate: "2026-11-27",
  endDate: "2026-11-30",
  startTime: "08:00",
  endTime: "10:00:00",
};
test("normalizes name and times", () => {
  expect(activityInputSchema.parse(valid)).toEqual({
    name: "Daily Scrum",
    startDate: "2026-11-27",
    endDate: "2026-11-30",
    startTime: "08:00:00",
    endTime: "10:00:00",
  });
});
test("rejects impossible date", () => {
  expect(
    activityInputSchema.safeParse({ ...valid, startDate: "2026-02-30" })
      .success,
  ).toBe(false);
});
test("rejects end date before start date", () => {
  const r = activityInputSchema.safeParse({ ...valid, endDate: "2026-11-26" });
  expect(r.success).toBe(false);
  expect(z.flattenError(r.error!).fieldErrors.endDate).toBeDefined();
});
test("rejects end time not after start time", () => {
  expect(
    activityInputSchema.safeParse({ ...valid, endTime: "08:00" }).success,
  ).toBe(false);
});
test("single-day activity is allowed", () => {
  expect(
    activityInputSchema.safeParse({ ...valid, endDate: "2026-11-27" }).success,
  ).toBe(true);
});
```

- [ ] **Step 2: เขียน integration test ของ service ที่ล้มก่อน**

```ts
let admin: Actor, mentor: Actor, playerId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const sm = await db.query.users.findFirst({
    where: eq(users.username, "demo-scrummaster"),
  });
  const m = await db.query.users.findFirst({
    where: eq(users.username, "demo-mentor"),
  });
  const p = await db.query.users.findFirst({
    where: eq(users.username, "p0-1"),
  });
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
  await expect(createActivity(mentor, input)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  const { id } = await createActivity(admin, input);
  await expect(updateActivity(mentor, id, input)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  await expect(setActivityActive(mentor, id, false)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  await expect(deleteActivity(mentor, id)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  await expect(listActivities(mentor)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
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
  await db
    .insert(checkIns)
    .values({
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
  await expect(updateActivity(admin, 999999, input)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
  await expect(deleteActivity(admin, 999999)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
});
```

- [ ] **Step 3: รันให้ล้ม** Run: `pnpm test && pnpm test:int` Expected: FAIL (module not found)
- [ ] **Step 4: Implement `schema.ts` และ `service.ts`**
- [ ] **Step 5: รันให้ผ่าน** Run: `pnpm test && pnpm test:int` Expected: all passed

---

### Task 4: Service เช็กอิน และ queries

**Files:**

- Create: `src/features/activities/checkin.ts`, `src/features/activities/checkin.int.test.ts`, `src/features/activities/queries.ts`, `src/features/activities/queries.int.test.ts`

**Interfaces:**

- Consumes: `db`, `Db`, `Tx`, `activities`, `checkIns`, `users`, `teams`, `canCheckIn`, `isAdmin`, `bangkokDate`, `bangkokTime`, `DomainError`, `Actor`
- Produces:
  - `type ToggleCheckInInput = { activityId: number; userId: number; date?: string }`
  - `toggleCheckIn(actor: Actor, input: unknown, opts?: { now?: Date; db?: Db | Tx }): Promise<{ status: "checked_in" | "cancelled"; checkinDate: string }>`
  - `type ActivitySummary = { id; name; startDate; endDate; startTime; endTime }`
  - `listActivitiesOn(date: string): Promise<ActivitySummary[]>` เฉพาะกิจกรรมที่ `isActive` และช่วงวันที่ครอบคลุม `date` เรียง `startTime`, `name`
  - `type CheckInEntry = { activityId: number; userId: number; checkedInAt: Date; checkedInByName: string }`
  - `listCheckIns(teamId: number, date: string): Promise<CheckInEntry[]>` เฉพาะเช็กอินที่ยังไม่ยกเลิก ของ player ในทีมนั้น ในวันนั้น

กติกาของ `toggleCheckIn` (ตรวจตามลำดับ ใช้ `exec = opts.db ?? db` และ `now = opts.now ?? new Date()`):

1. validate input ด้วย zod (`activityId`, `userId` เป็นจำนวนเต็มบวก, `date` ถ้ามีต้องเป็น `YYYY-MM-DD`) ไม่ผ่าน → `ZodError`
2. โหลดผู้ใช้เป้าหมาย ไม่พบ → `NOT_FOUND "ไม่พบผู้ใช้"` ถ้าไม่ใช่ `player`, `isActive = false` หรือไม่มีทีม → `VALIDATION "ผู้ใช้นี้เช็กอินไม่ได้"`
3. `canCheckIn(actor, target.teamId)` เป็น false → `FORBIDDEN "คุณไม่มีสิทธิ์เช็กอินให้ผู้เล่นคนนี้"`
4. โหลดกิจกรรม ไม่พบ → `NOT_FOUND "ไม่พบกิจกรรม"` ถ้า `isActive = false` → `VALIDATION "กิจกรรมนี้ปิดอยู่"` (ใช้กับ admin ด้วย)
5. วันที่และเวลา (`today = bangkokDate(now)`)
   - **ไม่ใช่ admin:** ถ้าส่ง `date` มาและไม่ใช่ `today` → `FORBIDDEN "เช็กอินย้อนหลังได้เฉพาะ admin"` ใช้ `date = today` ถ้า `today` อยู่นอกช่วงวันที่ → `VALIDATION "วันนี้ไม่อยู่ในช่วงวันที่ของกิจกรรม"` ถ้า `bangkokTime(now)` ไม่อยู่ใน `[startTime, endTime]` (รวมปลายทั้งสองข้าง) → `VALIDATION "ยังไม่อยู่ในช่วงเวลาเช็กอิน ({startTime 5 ตัวแรก}–{endTime 5 ตัวแรก})"` เช่น `"ยังไม่อยู่ในช่วงเวลาเช็กอิน (09:00–11:00)"`
   - **admin:** `date = input.date ?? today` ถ้าอยู่นอกช่วงวันที่ → `VALIDATION "วันที่เลือกไม่อยู่ในช่วงวันที่ของกิจกรรม"` ไม่ตรวจช่วงเวลา
6. ใน `exec.transaction`: `SELECT id FROM teams WHERE id = target.teamId FOR UPDATE` → หาเช็กอินที่ยังไม่ยกเลิกของ `(activityId, userId, date)` → ถ้ามี ให้ตั้ง `cancelledAt = now`, `cancelledBy = actor.id` แล้วคืน `"cancelled"` ถ้าไม่มี ให้ insert (`checkedInAt = now`, `checkedInBy = actor.id`) แล้วคืน `"checked_in"` ถ้าเจอ `23505` → `CONFLICT "มีการเช็กอินซ้ำพร้อมกัน กรุณาลองใหม่"`
   - ใส่ comment ที่จุด lock ทีมว่า slice 3 จะเขียน ledger ใน transaction นี้

- [ ] **Step 1: เขียน integration test ที่ล้มก่อน `checkin.int.test.ts`**

```ts
// 10:00 Bangkok = 03:00 UTC
const at = (bkk: string) => new Date(`${bkk}+07:00`);
let admin: Actor, mentor0: Actor, mentor1: Actor, po: Actor, playerActor: Actor;
let p01: number, p02: number, mentorUserId: number, actId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (username: string) =>
    (await db.query.users.findFirst({ where: eq(users.username, username) }))!;
  const sm = await u("demo-scrummaster"),
    m0 = await u("mentor0"),
    m1 = await u("mentor1"),
    dpo = await u("demo-po"),
    pl = await u("p0-1");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor0 = { id: m0.id, role: "mentor", teamId: m0.teamId };
  mentor1 = { id: m1.id, role: "mentor", teamId: m1.teamId };
  po = { id: dpo.id, role: "product_owner", teamId: null };
  playerActor = { id: pl.id, role: "player", teamId: pl.teamId };
  p01 = pl.id;
  p02 = (await u("p0-2")).id;
  mentorUserId = m0.id;
  const [a] = await db
    .insert(activities)
    .values({
      name: "ทดสอบ",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "09:00:00",
      endTime: "11:00:00",
    })
    .returning();
  actId = a.id;
});
const active = () =>
  db.$count(
    checkIns,
    and(eq(checkIns.activityId, actId), isNull(checkIns.cancelledAt)),
  );

test("mentor toggles own player: check in, cancel, check in again", async () => {
  const now = at("2026-11-28T10:00:00");
  expect(
    await toggleCheckIn(mentor0, { activityId: actId, userId: p01 }, { now }),
  ).toEqual({ status: "checked_in", checkinDate: "2026-11-28" });
  expect(
    (await toggleCheckIn(mentor0, { activityId: actId, userId: p01 }, { now }))
      .status,
  ).toBe("cancelled");
  expect(
    (await toggleCheckIn(mentor0, { activityId: actId, userId: p01 }, { now }))
      .status,
  ).toBe("checked_in");
  expect(await db.$count(checkIns, eq(checkIns.activityId, actId))).toBe(2);
  expect(await active()).toBe(1);
});
test("boundaries of the time window are inclusive", async () => {
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01 },
      { now: at("2026-11-28T09:00:00") },
    ),
  ).resolves.toBeDefined();
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p02 },
      { now: at("2026-11-28T11:00:00") },
    ),
  ).resolves.toBeDefined();
});
test("mentor of another team, player and product_owner are forbidden", async () => {
  const now = at("2026-11-28T10:00:00");
  for (const actor of [mentor1, playerActor, po]) {
    await expect(
      toggleCheckIn(actor, { activityId: actId, userId: p01 }, { now }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});
test("mentor outside the time window is rejected, admin is not", async () => {
  const now = at("2026-11-28T12:00:00");
  await expect(
    toggleCheckIn(mentor0, { activityId: actId, userId: p01 }, { now }),
  ).rejects.toMatchObject({
    code: "VALIDATION",
    message: "ยังไม่อยู่ในช่วงเวลาเช็กอิน (09:00–11:00)",
  });
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p01 }, { now }),
  ).resolves.toMatchObject({ status: "checked_in" });
});
test("today uses Bangkok date: 2026-11-30 23:30 UTC is already 2026-12-01 in Bangkok", async () => {
  const now = new Date("2026-11-30T23:30:00Z"); // 06:30 on 12-01 in Bangkok
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p01 }, { now }),
  ).rejects.toMatchObject({
    code: "VALIDATION",
    message: "วันที่เลือกไม่อยู่ในช่วงวันที่ของกิจกรรม",
  });
});
test("mentor outside the date range is rejected", async () => {
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01 },
      { now: at("2026-12-01T10:00:00") },
    ),
  ).rejects.toMatchObject({
    code: "VALIDATION",
    message: "วันนี้ไม่อยู่ในช่วงวันที่ของกิจกรรม",
  });
});
test("mentor cannot pick a date, even today's is the only one allowed", async () => {
  const now = at("2026-11-28T10:00:00");
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01, date: "2026-11-27" },
      { now },
    ),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    toggleCheckIn(
      mentor0,
      { activityId: actId, userId: p01, date: "2026-11-28" },
      { now },
    ),
  ).resolves.toMatchObject({ status: "checked_in" });
});
test("admin backdates within range and stores real click time", async () => {
  const now = at("2026-11-29T15:00:00");
  expect(
    await toggleCheckIn(
      admin,
      { activityId: actId, userId: p01, date: "2026-11-27" },
      { now },
    ),
  ).toEqual({ status: "checked_in", checkinDate: "2026-11-27" });
  const [row] = await db
    .select()
    .from(checkIns)
    .where(eq(checkIns.activityId, actId));
  expect(row.checkinDate).toBe("2026-11-27");
  expect(row.checkedInAt.toISOString()).toBe(now.toISOString());
  await expect(
    toggleCheckIn(
      admin,
      { activityId: actId, userId: p01, date: "2026-11-26" },
      { now },
    ),
  ).rejects.toMatchObject({ code: "VALIDATION" });
});
test("inactive activity is rejected even for admin", async () => {
  await db
    .update(activities)
    .set({ isActive: false })
    .where(eq(activities.id, actId));
  await expect(
    toggleCheckIn(
      admin,
      { activityId: actId, userId: p01 },
      { now: at("2026-11-28T10:00:00") },
    ),
  ).rejects.toMatchObject({ code: "VALIDATION", message: "กิจกรรมนี้ปิดอยู่" });
});
test("only active players can be checked in", async () => {
  const now = at("2026-11-28T10:00:00");
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: mentorUserId }, { now }),
  ).rejects.toMatchObject({
    code: "VALIDATION",
    message: "ผู้ใช้นี้เช็กอินไม่ได้",
  });
  await db.update(users).set({ isActive: false }).where(eq(users.id, p02));
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: p02 }, { now }),
  ).rejects.toMatchObject({ code: "VALIDATION" });
  await expect(
    toggleCheckIn(admin, { activityId: actId, userId: 999999 }, { now }),
  ).rejects.toMatchObject({ code: "NOT_FOUND" });
});
test("concurrent toggles serialize: one check-in then one cancel, no error", async () => {
  const now = at("2026-11-28T10:00:00");
  const results = await Promise.allSettled([
    toggleCheckIn(mentor0, { activityId: actId, userId: p01 }, { now }),
    toggleCheckIn(admin, { activityId: actId, userId: p01 }, { now }),
  ]);
  expect(results.every((r) => r.status === "fulfilled")).toBe(true);
  const statuses = results
    .map((r) => (r as PromiseFulfilledResult<{ status: string }>).value.status)
    .sort();
  expect(statuses).toEqual(["cancelled", "checked_in"]);
  expect(await active()).toBe(0);
});
test("invalid input is a ZodError", async () => {
  await expect(
    toggleCheckIn(
      admin,
      { activityId: "x", userId: p01 },
      { now: at("2026-11-28T10:00:00") },
    ),
  ).rejects.toBeInstanceOf(ZodError);
});
```

- [ ] **Step 2: เขียน integration test ที่ล้มก่อน `queries.int.test.ts`**

```ts
beforeEach(() => resetDemo(db, { DEMO_RESET: "true" }));
test("listActivitiesOn returns active activities covering the date, ordered by start time", async () => {
  await db.delete(checkIns);
  await db.delete(activities);
  await db.insert(activities).values([
    {
      name: "บ่าย",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "13:00:00",
      endTime: "14:00:00",
    },
    {
      name: "เช้า",
      startDate: "2026-11-28",
      endDate: "2026-11-28",
      startTime: "08:00:00",
      endTime: "09:00:00",
    },
    {
      name: "ปิด",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "07:00:00",
      endTime: "08:00:00",
      isActive: false,
    },
    {
      name: "หมดแล้ว",
      startDate: "2026-11-20",
      endDate: "2026-11-27",
      startTime: "07:00:00",
      endTime: "08:00:00",
    },
  ]);
  expect((await listActivitiesOn("2026-11-28")).map((a) => a.name)).toEqual([
    "เช้า",
    "บ่าย",
  ]);
});
test("listCheckIns returns only active check-ins of that team and date", async () => {
  await db.delete(checkIns); // seed history (Task 5) depends on the real date
  const t0 = (await listTeams())[0],
    t1 = (await listTeams())[1];
  const admin = (await db.query.users.findFirst({
    where: eq(users.username, "demo-scrummaster"),
  }))!;
  const actor = { id: admin.id, role: "scrum_master" as const, teamId: null };
  const [a] = await db
    .insert(activities)
    .values({
      name: "x",
      startDate: "2026-11-27",
      endDate: "2026-11-30",
      startTime: "00:00:00",
      endTime: "23:59:59",
    })
    .returning();
  const p = async (u: string) =>
    (await db.query.users.findFirst({ where: eq(users.username, u) }))!.id;
  const now = new Date("2026-11-28T03:00:00Z");
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p0-1") },
    { now },
  );
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p0-2") },
    { now },
  );
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p0-2") },
    { now },
  ); // cancelled
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p1-1") },
    { now },
  );
  await toggleCheckIn(
    actor,
    { activityId: a.id, userId: await p("p0-3"), date: "2026-11-27" },
    { now },
  );
  const list = await listCheckIns(t0.id, "2026-11-28");
  expect(list.map((c) => c.userId)).toEqual([await p("p0-1")]);
  expect(list[0]).toMatchObject({
    activityId: a.id,
    checkedInByName: "ScrumMaster ตัวอย่าง",
  });
  expect(await listCheckIns(t1.id, "2026-11-28")).toHaveLength(1);
});
```

- [ ] **Step 3: รันให้ล้ม** Run: `pnpm test:int` Expected: FAIL (module not found)
- [ ] **Step 4: Implement `checkin.ts` และ `queries.ts`**
- [ ] **Step 5: รันให้ผ่าน** Run: `pnpm test:int` Expected: all passed

---

### Task 5: Seed กิจกรรมและประวัติเช็กอิน

**Files:**

- Modify: `src/db/seed/data.ts`, `src/db/seed/index.ts`, `src/db/seed/seed.int.test.ts`

**Interfaces:**

- Consumes: `toggleCheckIn` (ส่ง `{ db: tx, now }`), `bangkokDate`, `addDays`, `activities`
- Produces: `seedDemo(db: Db | Tx, opts?: { now?: Date }): Promise<void>` และ `resetDemo(db, env, opts?: { now?: Date })` ส่ง `now` ต่อไปให้ `seedDemo` (ค่าเริ่มต้น `new Date()`)

ข้อมูล (`today = bangkokDate(now)` ช่วงวันที่ `addDays(today, -1)` ถึง `addDays(today, 8)` = 10 วัน ตาม spec หัวข้อ 11):

| name                   | เวลา                  | isActive |
| ---------------------- | --------------------- | -------- |
| `ลงทะเบียนเข้าค่าย`    | `00:00:00`–`23:59:59` | true     |
| `Daily Scrum`          | `08:30:00`–`09:30:00` | true     |
| `กิจกรรมกลุ่มสัมพันธ์` | `00:00:00`–`23:59:59` | true     |
| `กิจกรรมที่ยกเลิก`     | `13:00:00`–`15:00:00` | false    |

ประวัติ: admin (`demo-scrummaster`) เช็กอินย้อนหลังวันที่ `addDays(today, -1)` ให้ผู้เล่น `p{n}-1`, `p{n}-2`, `p{n}-3` ของทีม n = 0–4 ในกิจกรรม `ลงทะเบียนเข้าค่าย` (รวม 15 รายการ) ผ่าน `toggleCheckIn(adminActor, …, { db, now })` (ไม่ insert ตรง เพื่อให้ slice 3 ได้ ledger ตรงกันทันที)

- [ ] **Step 1: เพิ่ม test ที่ล้มก่อนใน `seed.int.test.ts`**

```ts
test("seeds activities around today and yesterday's check-ins", async () => {
  const now = new Date("2026-11-28T03:00:00Z");
  await resetDemo(db, { DEMO_RESET: "true" }, { now });
  expect(await db.$count(activities)).toBe(4);
  const names = (await listActivitiesOn("2026-11-28")).map((a) => a.name);
  expect(names).toHaveLength(3);
  expect(names).toEqual(
    expect.arrayContaining([
      "ลงทะเบียนเข้าค่าย",
      "Daily Scrum",
      "กิจกรรมกลุ่มสัมพันธ์",
    ]),
  );
  expect(await listActivitiesOn("2026-12-06")).toHaveLength(3); // +8 days
  expect(await listActivitiesOn("2026-12-07")).toHaveLength(0); // +9 days
  expect(
    await db.$count(
      checkIns,
      and(eq(checkIns.checkinDate, "2026-11-27"), isNull(checkIns.cancelledAt)),
    ),
  ).toBe(15);
});
```

- [ ] **Step 2: รันให้ล้ม** Run: `pnpm test:int` Expected: FAIL
- [ ] **Step 3: Implement** และตรวจว่า test เดิมของ seed, users และ auth ยังผ่าน (นับจำนวนผู้ใช้เท่าเดิม 63)
  - test `"delete removes unreferenced user"` ใน `src/features/users/service.int.test.ts` ลบ `p0-1` ซึ่งตอนนี้มีประวัติเช็กอินแล้ว ให้เปลี่ยนไปลบ `p5-1` (ทีม 5–9 ไม่มีประวัติ) และเพิ่ม test ว่าการลบ `p0-1` ได้ `CONFLICT` ข้อความ "ผู้ใช้นี้มีประวัติในระบบ ให้ปิดใช้งานแทนการลบ"
- [ ] **Step 4: รันให้ผ่าน** Run: `pnpm test:int` Expected: all passed
- [ ] **Step 5: ลองกับ DB dev** Run: `DEMO_RESET=true pnpm demo:reset` Expected: log สำเร็จ

---

### Task 6: หน้า `/admin/activities`

**Files:**

- Create: `src/lib/run-action.ts`, `src/app/(app)/admin/activities/page.tsx`, `activity-form.tsx`, `add-activity-button.tsx`, `activity-row-actions.tsx`, `actions.ts`, `e2e/activities.spec.ts`
- Modify: `src/app/(app)/admin/users/actions.ts` (ใช้ `runAction` แทน `run` ที่เขียนไว้ในไฟล์ พฤติกรรมเดิมทุกอย่าง), `src/components/app-shell.tsx` (เพิ่ม "จัดการกิจกรรม" → `/admin/activities` สำหรับ admin)

**Interfaces:**

- Consumes: service จาก Task 3, `getCurrentUser`, `requireAdmin`, `toActionError`
- Produces:
  - `runAction<T = void>(revalidate: string | string[], fn: (actor: CurrentUser) => Promise<T>): Promise<ActionResult<T>>` ไม่มีผู้ใช้ → `{ ok: false, error: "กรุณาเข้าสู่ระบบใหม่" }` error ทุกชนิด → `toActionError` สำเร็จ → `revalidatePath` ทุก path แล้วคืน `{ ok: true, data }`
  - actions: `createActivityAction(prev, formData)`, `updateActivityAction(id, prev, formData)`, `setActivityActiveAction(id, isActive)`, `deleteActivityAction(id)` validate `id` ด้วย `z.number().int().positive()` และ `isActive` ด้วย `z.boolean()` แล้ว revalidate `/admin/activities` และ `/check-in`

UI (ใช้รูปแบบและ component เดียวกับ `/admin/users`):

- หัวข้อ `<h1>` "จัดการกิจกรรม"
- ตารางคอลัมน์ ชื่อกิจกรรม, ช่วงวันที่ (`27/11/2026 – 30/11/2026` รูปแบบ `DD/MM/YYYY` ค.ศ.), เวลา (`09:00–11:00`), สถานะ (`Badge` "เปิด" / "ปิด") และ action
- ปุ่ม "เพิ่มกิจกรรม" เปิด Dialog ฟอร์มช่อง "ชื่อกิจกรรม", "วันที่เริ่ม" (`type="date"`), "วันที่สิ้นสุด" (`type="date"`), "เวลาเริ่ม" (`type="time"`), "เวลาสิ้นสุด" (`type="time"`) และปุ่ม "บันทึก"
- ต่อแถวมีปุ่ม "แก้ไข", "ปิดใช้งาน" / "เปิดใช้งาน", "ลบ" (ยืนยันใน Dialog ปุ่ม "ยืนยันการลบ")
- field error ใต้ช่อง และผลลัพธ์แสดงเป็น toast (ย้าย toast ไปไว้ใน `useEffect` ที่ผูกกับ state ไม่เรียกใน action ของ `useActionState`)

- [ ] **Step 1: เขียน E2E ที่ล้มก่อน `e2e/activities.spec.ts`**

```ts
test("scrummaster creates, deactivates and cannot delete a used activity", async ({
  page,
}) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "จัดการกิจกรรม" }).click();
  await page.getByRole("button", { name: "เพิ่มกิจกรรม" }).click();
  await page.getByLabel("ชื่อกิจกรรม").fill("กิจกรรม E2E");
  await page.getByLabel("วันที่เริ่ม").fill("2026-11-27");
  await page.getByLabel("วันที่สิ้นสุด").fill("2026-11-30");
  await page.getByLabel("เวลาเริ่ม").fill("09:00");
  await page.getByLabel("เวลาสิ้นสุด").fill("11:00");
  await page.getByRole("button", { name: "บันทึก" }).click();
  const row = page.getByRole("row", { name: /กิจกรรม E2E/ });
  await expect(row).toContainText("09:00–11:00");
  await row.getByRole("button", { name: "ปิดใช้งาน" }).click();
  await expect(row.getByText("ปิด", { exact: true })).toBeVisible();
  const used = page.getByRole("row", { name: /ลงทะเบียนเข้าค่าย/ });
  await used.getByRole("button", { name: "ลบ" }).click();
  await page.getByRole("button", { name: "ยืนยันการลบ" }).click();
  await expect(
    page.getByText("กิจกรรมนี้มีการเช็กอินแล้ว ให้ปิดใช้งานแทนการลบ"),
  ).toBeVisible();
});
test("mentor cannot open activity admin", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/admin/activities"))?.status()).toBe(404);
});
```

- [ ] **Step 2: รันให้ล้ม** Run: `pnpm test:e2e` Expected: FAIL (เฉพาะ spec ใหม่)
- [ ] **Step 3: Implement `runAction` แล้วย้าย users actions มาใช้** แล้วรัน `pnpm test:e2e` เพื่อยืนยันว่า spec ของ users ยังผ่าน
- [ ] **Step 4: Implement หน้าและ actions**
- [ ] **Step 5: รันให้ผ่าน** Run: `pnpm lint && pnpm typecheck && pnpm test:e2e` Expected: ผ่านทั้งหมด

---

### Task 7: หน้า `/check-in`, รายชื่อทีม และ Home

**Files:**

- Create: `src/app/(app)/check-in/page.tsx`, `check-in-button.tsx`, `actions.ts`, `src/app/(app)/teams/page.tsx`, `e2e/check-in.spec.ts`
- Modify: `src/app/(app)/page.tsx`, `src/components/app-shell.tsx`

**Interfaces:**

- Consumes: `toggleCheckIn`, `listActivitiesOn`, `listCheckIns`, `listTeams`, `getTeamWithMembers`, `canCheckIn`, `isAdmin`, `bangkokDate`, `runAction`, `requireUser`
- Produces: `toggleCheckInAction(activityId: number, userId: number, date: string | null): Promise<ActionResult<{ status: "checked_in" | "cancelled" }>>` validate ทุก argument ด้วย zod (`date` เป็น `YYYY-MM-DD` หรือ null) ส่ง `date` ต่อให้ service เฉพาะเมื่อไม่ใช่ null แล้ว revalidate `/check-in` และ `/`

เมนูใน AppShell (ตามลำดับ): หน้าหลัก, เช็กอิน (`/check-in` ทุก role), ทีมทั้งหมด (`/teams` ทุก role), ทีมของฉัน (เมื่อมีทีม), จัดการผู้ใช้ และจัดการกิจกรรม (admin)

หน้า `/check-in` (`searchParams`: `team`, `date`):

- `requireUser()` ทีมที่เลือก = `team` ถ้าเป็น id ที่มีอยู่ ถ้าไม่มี ใช้ทีมของผู้ใช้ ถ้าผู้ใช้ไม่มีทีม ใช้ทีมแรกตาม `displayOrder`
- วันที่ = `bangkokDate(new Date())` สำหรับทุกคน มีแค่ admin ที่ใช้ `date` จาก searchParams ได้ (ต้องเป็น `YYYY-MM-DD` ไม่อย่างนั้นใช้วันนี้) ของคนอื่นไม่สนใจค่า `date`
- หัวข้อ `<h1>` "เช็กอินกิจกรรม" แถบเลือกทีมเป็นลิงก์ของทั้ง 10 ทีม (ทีมที่เลือกอยู่ใช้ `aria-current="page"`) และ admin มีฟอร์ม GET ช่อง "วันที่" (`type="date"`, label "วันที่") กับปุ่ม "ดู" โดยคงค่าทีมไว้
- แต่ละกิจกรรมเป็น `<section aria-label={ชื่อกิจกรรม}>` แสดงชื่อและเวลา `HH:MM–HH:MM` และตารางผู้เล่นของทีม (จาก `getTeamWithMembers`) คอลัมน์ ชื่อ, สถานะ
  - ถ้า `canCheckIn(user, teamId)`: ปุ่ม "เช็กอิน" หรือ "ยกเลิก" (ถ้าเช็กอินแล้ว) กดแล้ว toast "เช็กอินแล้ว" หรือ "ยกเลิกเช็กอินแล้ว" ถ้า error ให้ toast ข้อความ error
  - ถ้าไม่มีสิทธิ์: แสดงข้อความ "เช็กอินแล้ว HH:MM" หรือ "–" ไม่มีปุ่ม
- ไม่มีกิจกรรม → "ไม่มีกิจกรรมในวันนี้"

หน้า `/teams`: `requireUser()` หัวข้อ `<h1>` "ทีมทั้งหมด" แสดง grid การ์ดทีม (รูปแบบ `object-contain`, แถบสี, ชื่อ) แต่ละการ์ดลิงก์ไป `/teams/{id}`

Home (`/`): เพิ่มหัวข้อ `<h2>` "กิจกรรมวันนี้" แสดงรายการ `listActivitiesOn(today)` (ชื่อ + เวลา) และลิงก์ "ไปหน้าเช็กอิน" ไม่มีกิจกรรม → "ไม่มีกิจกรรมในวันนี้"

- [ ] **Step 1: เขียน E2E ที่ล้มก่อน `e2e/check-in.spec.ts`** (seed ของ e2e มีกิจกรรม `ลงทะเบียนเข้าค่าย` ที่เปิดทั้งวัน)

```ts
test("mentor checks in and cancels own player", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "เช็กอิน", exact: true }).click();
  const section = page.getByRole("region", { name: "ลงทะเบียนเข้าค่าย" });
  const row = section.getByRole("row", { name: /ผู้เล่นตัวอย่าง/ });
  await row.getByRole("button", { name: "เช็กอิน" }).click();
  await expect(row.getByRole("button", { name: "ยกเลิก" })).toBeVisible();
  await row.getByRole("button", { name: "ยกเลิก" }).click();
  await expect(row.getByRole("button", { name: "เช็กอิน" })).toBeVisible();
});
test("player sees status read-only", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  await expect(
    page.getByRole("heading", { name: "เช็กอินกิจกรรม" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "เช็กอิน" })).toHaveCount(0);
});
test("mentor viewing another team has no buttons", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  await page.getByRole("link", { name: "มกุล 1" }).click();
  await expect(page.getByRole("button", { name: "เช็กอิน" })).toHaveCount(0);
});
test("admin can pick a date", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  await expect(page.getByLabel("วันที่")).toBeVisible();
});
test("everyone can list all teams", async ({ page }) => {
  await login(page, "demo-po");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "ทีมทั้งหมด" }).click();
  await expect(page.getByRole("link", { name: /มกุล \d/ })).toHaveCount(10);
});
test("home lists today's activities", async ({ page }) => {
  await login(page, "demo-player");
  await expect(
    page.getByRole("heading", { name: "กิจกรรมวันนี้" }),
  ).toBeVisible();
  await expect(page.getByText("ลงทะเบียนเข้าค่าย")).toBeVisible();
});
```

- [ ] **Step 2: รันให้ล้ม** Run: `pnpm test:e2e` Expected: FAIL (เฉพาะ spec ใหม่)
- [ ] **Step 3: Implement หน้า, action, button และเมนู**
- [ ] **Step 4: รันให้ผ่าน** Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e` Expected: ผ่านทั้งหมด

---

### Task 8: เอกสาร

**Files:**

- Modify: `AGENTS.md` (หัวข้อ Project Structure ให้ตรงกับไฟล์จริง และบรรทัด Plan ใน Project Summary ให้อ้าง plan ของ slice 2), `docs/handoff.md` (ขั้นตอนถัดไป: slice 2 เสร็จ ถัดไปคือ plan ของ slice 3 แต้ม + achievement)

- [ ] **Step 1: แก้เฉพาะส่วนที่ระบุ** ข้อความอื่นในทั้งสองไฟล์ต้องเหมือนเดิมทุกตัวอักษร `AGENTS.md` ใช้ภาษาอังกฤษ ส่วน `handoff.md` ใช้ภาษาไทย
- [ ] **Step 2: ตรวจ** Run: `find src e2e -type f | sort` แล้วเทียบกับ Project Structure ที่เขียน
