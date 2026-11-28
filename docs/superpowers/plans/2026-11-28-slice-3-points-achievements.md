# Slice 3 — แต้ม + Achievement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ทีมได้แต้มอัตโนมัติจากการเช็กอินตาม achievement ที่ผูกกับกิจกรรม (แบ่งตามจำนวนสมาชิก ณ ตอนนั้น) ยกเลิกเช็กอินแล้วแต้มถูกกลับรายการ admin จัดการ achievement และมอบหรือเพิกถอนรางวัลพิเศษได้ ทุกการเปลี่ยนแต้มลง ledger และ `teams.point_balance` ไม่ติดลบเสมอ หน้า Home แสดงยอดคงเหลือ แต้มสะสม และความคืบหน้า achievement ของทีม

**Architecture:** ledger แบบ append-only (`point_transactions`) คู่กับ `teams.point_balance` ที่มี `CHECK (>= 0)` ทุกการเขียนแต้มผ่านฟังก์ชันเดียว `postLedger(tx, …)` ซึ่งต้องเรียกภายใน transaction ที่ lock แถวทีมไว้แล้ว ฟังก์ชันนี้ insert แถว ledger แล้วอัปเดตยอดด้วย `UPDATE … WHERE point_balance + delta >= 0` ถ้ายอดไม่พอ จะ throw `DomainError` และ rollback ทั้ง transaction การคำนวณตัวเลขทำใน PostgreSQL (`numeric`) ทั้งหมด ไม่ใช้ float ของ JS กับค่าที่บันทึก

**Tech Stack:** เหมือน slice 2 ไม่มี dependency ใหม่

**Spec:** `docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md` (หัวข้อ 5 Concurrency, 6.3, 6.4, 7, 8, 9, 10, 11)

## Global Constraints

- ทำบน branch `main` **ห้าม commit, staging หรือเปลี่ยน branch** (เจ้าของโปรเจกต์ commit เอง)
- ไม่มี dependency ใหม่
- `service.ts`, `queries.ts`, `ledger.ts` และไฟล์ใน `src/db/` ห้าม import จาก `next/*` หรือ `next-auth`
- ทุกหน้าเรียก `requireUser()` / `requireAdmin()` เอง และทุก Server Action ใช้ `runAction` และ validate ทุก argument ด้วย zod
- service ตรวจสิทธิ์เอง ข้อความ error ภาษาไทยผ่าน `DomainError` และอ่าน pg error code ด้วย `pgCode` (`@/lib/pg-error`)
- ค่าแต้มที่บันทึกเป็น `numeric(12,4)` ซึ่ง drizzle คืนเป็น string ห้ามแปลงเป็น `Number` เพื่อคำนวณแล้วบันทึกกลับ ให้คำนวณใน SQL (`round(points::numeric / size, 4)`, `SUM`, `-amount`)
- **ทุกการเขียน `point_transactions` หรือ `teams.point_balance` ต้องผ่าน `postLedger` เท่านั้น** และต้องอยู่หลัง `SELECT … FROM teams … FOR UPDATE` ใน transaction เดียวกัน
- แสดงแต้มบน UI เป็นจำนวนเต็ม (ปัดครึ่งขึ้น) ผ่าน `formatPoints`
- FK ทุกตัว `ON DELETE RESTRICT` UI ภาษาไทยอย่างเดียว ข้อมูล seed เป็นข้อมูลสมมติ ห้ามแก้ `legacy/`

## Review Focus

1. **ยอดคงเหลือไม่ตรงกับ ledger** (เช่น เขียน ledger แต่ไม่อัปเดตยอด หรือกลับกัน หรือเช็กอินพร้อมกันหลายคนในทีมเดียว) → `point_balance` ต้องเท่ากับ `SUM(amount)` ของทีมเสมอ (test invariant ใน Task 2, 3, 4)
2. **ยกเลิกเช็กอินหรือเพิกถอนรางวัลหลังทีมใช้แต้มไปแล้ว** → ถูกปฏิเสธด้วยข้อความภาษาไทย ไม่มีแถวใดถูกบันทึก (test ใน Task 3 และ 4)
3. **เปลี่ยนจำนวนสมาชิกหรือแต้มของ achievement หลังมีเช็กอินแล้ว** → แถวเก่าไม่เปลี่ยน การยกเลิกกลับรายการด้วยค่าเดิมที่บันทึกไว้ (test ใน Task 3)
4. **ผู้เล่นหรือพี่เลี้ยงเปิด Home ด้วย `?team=` ของทีมอื่น** → ยังเห็นแต้มของทีมตัวเองเท่านั้น (test ใน Task 8)
5. **เปลี่ยนประเภทหรือกิจกรรมของ achievement ที่มีประวัติแต้มแล้ว** → ถูกปฏิเสธ เพื่อไม่ให้ ledger เก่าความหมายผิด (test ใน Task 6)

---

## File Structure

```
src/db/schema.ts                            (แก้) achievementKind, pointKind, achievements, specialAwards, pointTransactions
src/db/schema.int.test.ts                   (แก้)
drizzle/0002_*.sql
src/lib/points.ts, points.test.ts           formatPoints
src/features/points/ledger.ts               postLedger, activePlayerCount, reversalRows
src/features/points/ledger.int.test.ts
src/features/points/invariant.ts            assertLedgerConsistent (test helper ใช้ใน int test หลายไฟล์)
src/features/points/queries.ts              getTeamPoints, listTeamAchievements
src/features/points/queries.int.test.ts
src/features/achievements/schema.ts, schema.test.ts
src/features/achievements/service.ts, service.int.test.ts
src/features/special-awards/service.ts, service.int.test.ts
src/features/activities/checkin.ts          (แก้) เขียน ledger
src/features/activities/checkin.int.test.ts (แก้)
src/db/seed/data.ts, index.ts, seed.int.test.ts   (แก้)
src/app/(app)/admin/achievements/           page.tsx, achievement-form.tsx, add-achievement-button.tsx, achievement-row-actions.tsx, actions.ts
src/app/(app)/admin/special-awards/         page.tsx, award-form.tsx, revoke-button.tsx, actions.ts
src/app/(app)/page.tsx                      (แก้) แต้มของทีม
src/components/app-shell.tsx                (แก้) เมนู
e2e/achievements.spec.ts, e2e/points.spec.ts
```

---

### Task 1: Schema แต้ม achievement และรางวัลพิเศษ

**Files:** Modify `src/db/schema.ts`, `src/db/schema.int.test.ts` · Create `drizzle/0002_*.sql` (ผ่าน `pnpm db:generate`)

**Interfaces — Produces (`@/db/schema`):**
- `achievementKind = pgEnum("achievement_kind", ["activity", "special"])`
- `pointKind = pgEnum("point_kind", ["checkin", "checkin_reversal", "special_award", "special_award_reversal", "purchase"])`
- `achievements`: `id` identity, `name` text not null, `detail` text null, `points` integer not null, `kind` achievementKind not null, `activityId` FK → activities null, `createdAt`, `updatedAt`
  - `CHECK achievements_points_positive`: `points > 0`
  - `CHECK achievements_kind_activity`: `(kind = 'activity') = (activity_id IS NOT NULL)`
- `specialAwards` (ตาราง `special_awards`): `id` identity, `teamId` FK → teams, `achievementId` FK → achievements, `awardedBy` FK → users, `awardedAt` timestamptz not null, `revokedAt` timestamptz null, `revokedBy` FK → users null
- `pointTransactions` (ตาราง `point_transactions`): `id` identity, `teamId` FK → teams not null, `kind` pointKind not null, `amount` numeric(12,4) not null, `achievementId` FK null, `checkInId` FK → check_ins null, `specialAwardId` FK → special_awards null, `createdBy` FK → users not null, `createdAt` timestamptz not null default now
  - `CHECK point_transactions_refs`: `(kind IN ('checkin','checkin_reversal') AND check_in_id IS NOT NULL AND achievement_id IS NOT NULL AND special_award_id IS NULL) OR (kind IN ('special_award','special_award_reversal') AND special_award_id IS NOT NULL AND achievement_id IS NOT NULL AND check_in_id IS NULL) OR kind = 'purchase'` (slice 4 จะเพิ่ม `purchase_id` แล้วเข้มงวดเงื่อนไขของ `purchase`)
  - `CHECK point_transactions_sign`: `(kind IN ('checkin','special_award') AND amount > 0) OR (kind IN ('checkin_reversal','special_award_reversal','purchase') AND amount < 0)`
  - index `point_transactions_team_kind_idx` บน `(team_id, kind)` · index บน `check_in_id` และ `special_award_id`
- FK ทุกตัว `onDelete: "restrict"`

- [ ] **Step 1: เพิ่ม test ที่ล้มก่อนใน `schema.int.test.ts`** (ใช้ `pgError`, `team()`, `base`, `activity()` ที่มีอยู่)

```ts
test("activity achievement requires activity_id and special must not have one", async () => {
  const a = await activity();
  await expect(db.insert(achievements).values({ name: "x", points: 10, kind: "activity" })).rejects.toMatchObject(pgError(/achievements_kind_activity/));
  await expect(db.insert(achievements).values({ name: "x", points: 10, kind: "special", activityId: a.id })).rejects.toMatchObject(pgError(/achievements_kind_activity/));
  await expect(db.insert(achievements).values({ name: "x", points: 0, kind: "special" })).rejects.toMatchObject(pgError(/achievements_points_positive/));
});
test("ledger rows must reference what their kind needs and have the right sign", async () => {
  const t = await team();
  const [u] = await db.insert(users).values({ ...base, username: "lp", role: "player", teamId: t.id }).returning();
  const [ach] = await db.insert(achievements).values({ name: "s", points: 10, kind: "special" }).returning();
  const [award] = await db.insert(specialAwards).values({ teamId: t.id, achievementId: ach.id, awardedBy: u.id, awardedAt: new Date() }).returning();
  const row = { teamId: t.id, achievementId: ach.id, specialAwardId: award.id, createdBy: u.id };
  await expect(db.insert(pointTransactions).values({ ...row, kind: "checkin", amount: "10" })).rejects.toMatchObject(pgError(/point_transactions_refs/));
  await expect(db.insert(pointTransactions).values({ ...row, kind: "special_award", amount: "-10" })).rejects.toMatchObject(pgError(/point_transactions_sign/));
  await expect(db.insert(pointTransactions).values({ ...row, kind: "special_award", amount: "10" })).resolves.toBeDefined();
});
```

- [ ] **Step 2: รันให้ล้ม** `pnpm test:int` → FAIL (export ไม่มี)
- [ ] **Step 3: เขียน schema** แล้ว `pnpm db:generate && pnpm db:migrate` → มี `drizzle/0002_*.sql` ไฟล์เดียว ที่มีทั้ง enum, ตาราง, CHECK และ index
- [ ] **Step 4: รันให้ผ่าน** `pnpm test:int` → all passed

---

### Task 2: Ledger core และ formatPoints

**Files:** Create `src/lib/points.ts`, `src/lib/points.test.ts`, `src/features/points/ledger.ts`, `src/features/points/invariant.ts`, `src/features/points/ledger.int.test.ts`

**Interfaces — Produces:**
- `formatPoints(amount: string): string` → จำนวนเต็มแบบปัดครึ่งขึ้น จาก string `numeric` (ค่าที่ ≥ 0 ใช้ `Math.round(Number(amount))` ได้ ค่าติดลบให้ปัดออกจากศูนย์ เช่น `"-2.5000"` → `"-3"`) ใส่ตัวคั่นหลักพันแบบ `toLocaleString("en-US")`
- `type LedgerKind = (typeof pointKind.enumValues)[number]`
- `type LedgerRow = { kind: LedgerKind; amount: SQL | string; achievementId?: number; checkInId?: number; specialAwardId?: number }`
- `postLedger(tx: Tx, args: { teamId: number; createdBy: number; rows: LedgerRow[]; insufficientMessage: string; now?: Date }): Promise<{ balance: string }>`
  - **ผู้เรียกต้อง lock แถวทีมใน `tx` แล้ว** (ใส่ใน JSDoc)
  - `rows` ว่าง → ไม่เขียนอะไร คืนยอดปัจจุบัน
  - insert ทุกแถว (`createdAt = now ?? new Date()`) แล้ว `UPDATE teams SET point_balance = point_balance + (SELECT SUM(amount) FROM point_transactions WHERE id = ANY(<ids ที่เพิ่ง insert>)) WHERE id = teamId AND point_balance + (…same…) >= 0 RETURNING point_balance` ถ้าไม่มีแถวกลับมา → `DomainError("CONFLICT", insufficientMessage)` ถ้าเจอ `23514` (CHECK) ก็แปลงเป็น error เดียวกัน
- `activePlayerCount(exec: Db | Tx, teamId: number): Promise<number>` → จำนวน user ที่ `role = 'player'`, `is_active = true`, `team_id = teamId`
- `reversalRows(exec: Db | Tx, source: { checkInId: number } | { specialAwardId: number }): Promise<LedgerRow[]>` → อ่านแถว `checkin` หรือ `special_award` ของ source นั้น แล้วคืนแถว `checkin_reversal` / `special_award_reversal` ที่ `amount` = `-amount` เดิม (ค่า string ที่ได้จาก DB แล้วกลับเครื่องหมายด้วย SQL `sql\`${amount}::numeric * -1\`` หรืออ่านด้วย `-amount` ใน select) และ id อ้างอิงเดิม
- `assertLedgerConsistent(exec: Db | Tx): Promise<void>` (`invariant.ts`) → query ว่าทุกทีม `point_balance = COALESCE(SUM(amount), 0)` ถ้าไม่ตรง throw พร้อมรายชื่อทีม (ใช้ใน int test เท่านั้น)

- [ ] **Step 1: เขียน test ที่ล้มก่อน**

```ts
// points.test.ts
test("formatPoints rounds half up and groups thousands", () => {
  expect(formatPoints("14.2857")).toBe("14");
  expect(formatPoints("0.5000")).toBe("1");
  expect(formatPoints("2.4999")).toBe("2");
  expect(formatPoints("1234.5000")).toBe("1,235");
  expect(formatPoints("0.0000")).toBe("0");
});

// ledger.int.test.ts
let teamId: number, userId: number, achId: number, awardId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const t = (await listTeams())[9]; // ทีม 9 ไม่มีประวัติใน seed
  teamId = t.id;
  userId = (await db.query.users.findFirst({ where: eq(users.username, "demo-scrummaster") }))!.id;
  const [a] = await db.insert(achievements).values({ name: "ทดสอบ", points: 10, kind: "special" }).returning();
  achId = a.id;
  const [aw] = await db.insert(specialAwards).values({ teamId, achievementId: achId, awardedBy: userId, awardedAt: new Date() }).returning();
  awardId = aw.id;
});
const post = (rows: LedgerRow[]) => db.transaction(async (tx) => {
  await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).for("update");
  return postLedger(tx, { teamId, createdBy: userId, rows, insufficientMessage: "แต้มไม่พอ" });
});
const balance = async () => (await db.query.teams.findFirst({ where: eq(teams.id, teamId) }))!.pointBalance;

test("posting rows updates balance in the same transaction", async () => {
  expect(await post([{ kind: "special_award", amount: sql`round(10::numeric / 3, 4)`, achievementId: achId, specialAwardId: awardId }])).toEqual({ balance: "3.3333" });
  await assertLedgerConsistent(db);
});
test("a post that would go negative writes nothing", async () => {
  await post([{ kind: "special_award", amount: "10", achievementId: achId, specialAwardId: awardId }]);
  await expect(post([{ kind: "special_award_reversal", amount: "-10.0001", achievementId: achId, specialAwardId: awardId }])).rejects.toMatchObject({ code: "CONFLICT", message: "แต้มไม่พอ" });
  expect(await balance()).toBe("10.0000");
  expect(await db.$count(pointTransactions, eq(pointTransactions.teamId, teamId))).toBe(1);
  await assertLedgerConsistent(db);
});
test("reversalRows mirrors the source rows with the opposite sign", async () => {
  await post([{ kind: "special_award", amount: "7.1234", achievementId: achId, specialAwardId: awardId }]);
  const rev = await reversalRows(db, { specialAwardId: awardId });
  expect(rev).toHaveLength(1);
  expect(rev[0]).toMatchObject({ kind: "special_award_reversal", achievementId: achId, specialAwardId: awardId });
  await post(rev);
  expect(await balance()).toBe("0.0000");
});
test("activePlayerCount counts only active players of the team", async () => {
  const t0 = (await listTeams())[0];
  expect(await activePlayerCount(db, t0.id)).toBe(5); // 4 players + demo-player
  await db.update(users).set({ isActive: false }).where(eq(users.username, "p0-1"));
  expect(await activePlayerCount(db, t0.id)).toBe(4);
});
```

- [ ] **Step 2: รันให้ล้ม** `pnpm test && pnpm test:int` → FAIL
- [ ] **Step 3: Implement** ตาม Interfaces
- [ ] **Step 4: รันให้ผ่าน** `pnpm test && pnpm test:int` → all passed

---

### Task 3: เช็กอินเขียน ledger

**Files:** Modify `src/features/activities/checkin.ts`, `src/features/activities/checkin.int.test.ts`

**Interfaces:** `toggleCheckIn` signature เดิม เพิ่มพฤติกรรมภายใน transaction (หลัง lock และ re-check ที่มีอยู่):
- **check-in ใหม่:** insert check-in (`.returning({ id })`) → `size = activePlayerCount(tx, teamId)` → สำหรับทุก achievement ที่ `kind = 'activity'` และ `activity_id = activityId` สร้างแถว `{ kind: "checkin", amount: sql\`round(${points}::numeric / ${size}, 4)\`, achievementId, checkInId }` → `postLedger(tx, { teamId, createdBy: actor.id, rows, insufficientMessage: "ทีมใช้แต้มไปแล้ว ยกเลิกไม่ได้", now })` (กิจกรรมที่ไม่มี achievement → rows ว่าง ไม่เขียน)
- **ยกเลิก:** `rows = reversalRows(tx, { checkInId: existing.id })` → `postLedger(…, insufficientMessage: "ทีมใช้แต้มไปแล้ว ยกเลิกไม่ได้")` → แล้วจึงตั้ง `cancelledAt` (ถ้า postLedger throw ก็ไม่มีอะไรถูกบันทึก)
- no-op ตาม intent ไม่เขียน ledger

- [ ] **Step 1: เพิ่ม test ที่ล้มก่อน** (ใน `beforeEach` เดิมที่สร้างกิจกรรม `actId` 09:00–11:00 ให้เพิ่ม achievement 2 ตัวผูกกับ `actId`: 100 และ 30 แต้ม และใช้ทีม 0 ที่มีผู้เล่น active 5 คน)

```ts
const t0Balance = async () => (await db.query.teams.findFirst({ where: eq(teams.id, mentor0.teamId!) }))!.pointBalance;
test("check-in posts one ledger row per achievement split by team size; cancel reverses it", async () => {
  const before = await t0Balance();
  const now = at("2026-11-28T10:00:00");
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now });
  const rows = await db.select().from(pointTransactions).where(eq(pointTransactions.kind, "checkin")).orderBy(desc(pointTransactions.id)).limit(2);
  expect(rows.map((r) => r.amount).sort()).toEqual(["20.0000", "6.0000"]);
  expect(Number(await t0Balance()) - Number(before)).toBeCloseTo(26, 4);
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now });
  expect(await t0Balance()).toBe(before);
  await assertLedgerConsistent(db);
});
test("cancel is refused when the team has spent the points, and nothing changes", async () => {
  const now = at("2026-11-28T10:00:00");
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now });
  await db.update(teams).set({ pointBalance: "5" }).where(eq(teams.id, mentor0.teamId!)); // จำลองว่าทีมใช้แต้มไปแล้ว
  await expect(toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now })).rejects.toMatchObject({ code: "CONFLICT", message: "ทีมใช้แต้มไปแล้ว ยกเลิกไม่ได้" });
  expect(await active()).toBe(1);
  expect(await t0Balance()).toBe("5.0000");
});
test("team size and achievement points at check-in time are kept; cancel uses recorded values", async () => {
  const now = at("2026-11-28T10:00:00");
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "check_in" }, { now }); // size 5 → 20 + 6
  await db.update(users).set({ isActive: false }).where(eq(users.username, "p0-4")); // size 4
  await db.update(achievements).set({ points: 1000 }).where(eq(achievements.activityId, actId));
  await toggleCheckIn(mentor0, { activityId: actId, userId: p02, intent: "check_in" }, { now }); // 1000/4 * 2 = 500
  await toggleCheckIn(mentor0, { activityId: actId, userId: p01, intent: "cancel" }, { now });
  const reversal = await db.select({ s: sql<string>`sum(amount)` }).from(pointTransactions).where(eq(pointTransactions.kind, "checkin_reversal"));
  expect(reversal[0].s).toBe("-26.0000");
  await assertLedgerConsistent(db);
});
test("parallel check-ins of different players in one team keep the balance consistent", async () => {
  const now = at("2026-11-28T10:00:00");
  await Promise.all(["p0-1", "p0-2", "p0-3"].map(async (u) => {
    const id = (await db.query.users.findFirst({ where: eq(users.username, u) }))!.id;
    return toggleCheckIn(admin, { activityId: actId, userId: id, intent: "check_in" }, { now });
  }));
  await assertLedgerConsistent(db);
});
test("activity without achievements writes no ledger rows", async () => {
  const [plain] = await db.insert(activities).values({ name: "ไม่มีแต้ม", startDate: "2026-11-27", endDate: "2026-11-30", startTime: "09:00:00", endTime: "11:00:00" }).returning();
  const before = await db.$count(pointTransactions);
  await toggleCheckIn(mentor0, { activityId: plain.id, userId: p01, intent: "check_in" }, { now: at("2026-11-28T10:00:00") });
  expect(await db.$count(pointTransactions)).toBe(before);
});
```

- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm test:int` (รัน 2 รอบ)

---

### Task 4: Service รางวัลพิเศษ

**Files:** Create `src/features/special-awards/service.ts`, `service.int.test.ts`

**Interfaces — Produces:**
- `type SpecialAwardRow = { id; teamId; teamName; achievementId; achievementName; points: number; awardedAt: Date; awardedByName: string; revokedAt: Date | null }`
- `listSpecialAwards(actor): Promise<SpecialAwardRow[]>` (admin) เรียงใหม่สุดก่อน (`awardedAt desc, id desc`)
- `awardSpecial(actor, input: unknown, opts?: { now?: Date; db?: Db | Tx }): Promise<{ id: number }>`
  - input `{ teamId: number, achievementId: number }` (zod รับ string ตัวเลขด้วย)
  - ลำดับ: `assertAdmin` → validate → ทีมไม่มี → `VALIDATION "ไม่พบทีมที่เลือก"` → achievement ไม่มี → `VALIDATION "ไม่พบ achievement ที่เลือก"` → ไม่ใช่ `special` → `VALIDATION "achievement นี้ไม่ใช่รางวัลพิเศษ"`
  - transaction: lock ทีม → insert `special_awards` → `postLedger` แถว `{ kind: "special_award", amount: String(points), achievementId, specialAwardId }`
- `revokeSpecial(actor, id: number, opts?: { now?: Date; db?: Db | Tx }): Promise<void>`
  - `assertAdmin` → ไม่พบ → `NOT_FOUND "ไม่พบรางวัล"`
  - transaction: lock ทีม → อ่าน award ใหม่ ถ้า `revokedAt` ไม่ใช่ null → `CONFLICT "รางวัลนี้ถูกเพิกถอนแล้ว"` → `postLedger(reversalRows(tx, { specialAwardId: id }), insufficientMessage: "ทีมใช้แต้มไปแล้ว เพิกถอนไม่ได้")` → ตั้ง `revokedAt = now`, `revokedBy`

- [ ] **Step 1: เขียน integration test ที่ล้มก่อน**

```ts
let admin: Actor, mentor: Actor, team9: number, special: number, activityAch: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const sm = await u("demo-scrummaster"), m = await u("demo-mentor");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor = { id: m.id, role: "mentor", teamId: m.teamId };
  team9 = (await listTeams())[9].id;
  special = (await db.insert(achievements).values({ name: "ช่วยเหลือทีมอื่น", points: 100, kind: "special" }).returning())[0].id;
  const act = (await db.query.activities.findFirst())!;
  activityAch = (await db.insert(achievements).values({ name: "ทดสอบกิจกรรม", points: 10, kind: "activity", activityId: act.id }).returning())[0].id;
});
const bal = async () => (await db.query.teams.findFirst({ where: eq(teams.id, team9) }))!.pointBalance;

test("non-admin cannot award, revoke or list", async () => {
  await expect(awardSpecial(mentor, { teamId: team9, achievementId: special })).rejects.toMatchObject({ code: "FORBIDDEN" });
  const { id } = await awardSpecial(admin, { teamId: team9, achievementId: special });
  await expect(revokeSpecial(mentor, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(listSpecialAwards(mentor)).rejects.toMatchObject({ code: "FORBIDDEN" });
});
test("award adds points; the same award can be given twice; revoke reverses one", async () => {
  const a = await awardSpecial(admin, { teamId: team9, achievementId: special });
  await awardSpecial(admin, { teamId: team9, achievementId: special });
  expect(await bal()).toBe("200.0000");
  await revokeSpecial(admin, a.id);
  expect(await bal()).toBe("100.0000");
  await expect(revokeSpecial(admin, a.id)).rejects.toMatchObject({ code: "CONFLICT", message: "รางวัลนี้ถูกเพิกถอนแล้ว" });
  expect((await listSpecialAwards(admin)).find((r) => r.id === a.id)).toMatchObject({ teamName: "มกุล 9", achievementName: "ช่วยเหลือทีมอื่น", points: 100, awardedByName: "ScrumMaster ตัวอย่าง" });
  await assertLedgerConsistent(db);
});
test("activity achievement cannot be awarded; unknown team/achievement rejected", async () => {
  await expect(awardSpecial(admin, { teamId: team9, achievementId: activityAch })).rejects.toMatchObject({ code: "VALIDATION", message: "achievement นี้ไม่ใช่รางวัลพิเศษ" });
  await expect(awardSpecial(admin, { teamId: 999999, achievementId: special })).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบทีมที่เลือก" });
  await expect(awardSpecial(admin, { teamId: team9, achievementId: 999999 })).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบ achievement ที่เลือก" });
});
test("revoke after the team spent the points is refused and changes nothing", async () => {
  const a = await awardSpecial(admin, { teamId: team9, achievementId: special });
  await db.update(teams).set({ pointBalance: "50" }).where(eq(teams.id, team9));
  await expect(revokeSpecial(admin, a.id)).rejects.toMatchObject({ code: "CONFLICT", message: "ทีมใช้แต้มไปแล้ว เพิกถอนไม่ได้" });
  expect((await db.query.specialAwards.findFirst({ where: eq(specialAwards.id, a.id) }))!.revokedAt).toBeNull();
});
test("concurrent revokes of the same award: exactly one succeeds", async () => {
  const a = await awardSpecial(admin, { teamId: team9, achievementId: special });
  const r = await Promise.allSettled([revokeSpecial(admin, a.id), revokeSpecial(admin, a.id)]);
  expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(await bal()).toBe("0.0000");
  await assertLedgerConsistent(db);
});
```


- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm test:int`

---

### Task 5: Queries แต้ม และ seed achievement / รางวัลพิเศษ

**Files:** Create `src/features/points/queries.ts`, `queries.int.test.ts` · Modify `src/db/seed/data.ts`, `index.ts`, `seed.int.test.ts`

**Interfaces — Produces:**
- `getTeamPoints(teamId: number): Promise<{ balance: string; earned: string }>` → `earned` = `COALESCE(SUM(amount), 0)` ทุก kind ยกเว้น `purchase` (string 4 ตำแหน่ง)
- `type TeamAchievement = { achievementId; name; detail: string | null; kind: "activity" | "special"; points: number; count: number; earned: string }`
- `listTeamAchievements(teamId: number): Promise<TeamAchievement[]>` → ทุก achievement (รวมที่ยังไม่ได้) เรียงแบบเดียวกับ `listAchievements`
  - `count` = จำนวนแถว `checkin` − จำนวนแถว `checkin_reversal` (แบบ activity) หรือจำนวน award ที่ยังไม่ถูกเพิกถอน (แบบ special) ของทีมนั้น
  - `earned` = `SUM(amount)` ของทีมและ achievement นั้น (ทุก kind ที่ผูก achievement)

ข้อมูล seed (เพิ่มใน `data.ts` และ insert **ก่อน**ประวัติเช็กอิน เพื่อให้ประวัติได้แต้ม):

| name | kind | กิจกรรม | points | detail |
|---|---|---|---|---|
| `ลงทะเบียนครบ` | activity | `ลงทะเบียนเข้าค่าย` | 100 | `ลงทะเบียนเข้าค่ายครบทุกคน` |
| `เข้าร่วม Daily Scrum` | activity | `Daily Scrum` | 50 | `เข้าร่วม Daily Scrum ตรงเวลา` |
| `สามัคคีกลุ่ม` | activity | `กิจกรรมกลุ่มสัมพันธ์` | 80 | `ร่วมกิจกรรมกลุ่มสัมพันธ์` |
| `ทีมนำเสนอยอดเยี่ยม` | special | – | 200 | `นำเสนองานได้โดดเด่น` |
| `ช่วยเหลือทีมอื่น` | special | – | 100 | `ช่วยเหลือทีมอื่นในค่าย` |

หลังประวัติเช็กอินเดิม ให้ `awardSpecial(adminActor, { teamId, achievementId: ทีมนำเสนอยอดเยี่ยม }, { db, now })` ให้ทีม 0 และทีม 2

ยอดที่คาดหวัง (ทีม 0 มีผู้เล่น 5 คน รวม demo-player, ทีม 2 มี 6 คน): ทีม 0 = 3 × 20 + 200 = `260.0000` · ทีม 1 = 3 × 20 = `60.0000` · ทีม 2 = 3 × 16.6667 + 200 = `250.0001` · ทีม 3 = 3 × 25 = `75.0000` · ทีม 4 = `60.0000` · ทีม 5–9 = `0.0000`

- [ ] **Step 1: เขียน test ที่ล้มก่อน**

```ts
// seed.int.test.ts (เพิ่ม)
test("seeded balances follow the ledger", async () => {
  await resetDemo(db, { DEMO_RESET: "true" }, { now: new Date("2026-11-28T03:00:00Z") });
  const balances = (await db.select({ order: teams.displayOrder, b: teams.pointBalance }).from(teams).orderBy(teams.displayOrder)).map((r) => r.b);
  expect(balances).toEqual(["260.0000", "60.0000", "250.0001", "75.0000", "60.0000", "0.0000", "0.0000", "0.0000", "0.0000", "0.0000"]);
  expect(await db.$count(achievements)).toBe(5);
  expect(await db.$count(specialAwards)).toBe(2);
  await assertLedgerConsistent(db);
});

// queries.int.test.ts
beforeEach(() => resetDemo(db, { DEMO_RESET: "true" }));
test("team points: balance and earned", async () => {
  const t0 = (await listTeams())[0];
  expect(await getTeamPoints(t0.id)).toEqual({ balance: "260.0000", earned: "260.0000" });
});
test("team achievements show counts and earned per achievement, including zero rows", async () => {
  const t0 = (await listTeams())[0];
  const list = await listTeamAchievements(t0.id);
  expect(list).toHaveLength(5);
  expect(list.find((a) => a.name === "ลงทะเบียนครบ")).toMatchObject({ count: 3, earned: "60.0000", points: 100 });
  expect(list.find((a) => a.name === "ทีมนำเสนอยอดเยี่ยม")).toMatchObject({ count: 1, earned: "200.0000" });
  expect(list.find((a) => a.name === "สามัคคีกลุ่ม")).toMatchObject({ count: 0, earned: "0.0000" });
});
test("cancelled check-ins and revoked awards do not count", async () => {
  const t0 = (await listTeams())[0];
  const admin = (await db.query.users.findFirst({ where: eq(users.username, "demo-scrummaster") }))!;
  const actor = { id: admin.id, role: "scrum_master" as const, teamId: null };
  const award = (await db.query.specialAwards.findFirst({ where: eq(specialAwards.teamId, t0.id) }))!;
  await revokeSpecial(actor, award.id);
  const list = await listTeamAchievements(t0.id);
  expect(list.find((a) => a.name === "ทีมนำเสนอยอดเยี่ยม")).toMatchObject({ count: 0, earned: "0.0000" });
});
```

- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm test:int` แล้ว `DEMO_RESET=true pnpm demo:reset`

---

### Task 6: Service จัดการ achievement (admin)

**Files:** Create `src/features/achievements/schema.ts`, `schema.test.ts`, `service.ts`, `service.int.test.ts`

**Interfaces — Produces:**
- `achievementInputSchema` (zod):
  - `name` trim 1–200 ("กรุณากรอกชื่อ achievement")
  - `detail` trim ≤ 1000 ค่าว่าง → `null`
  - `points` แปลงเป็นจำนวนเต็ม 1–100000 ("แต้มต้องเป็นจำนวนเต็ม 1–100000") รับทั้ง number และ string ตัวเลขจากฟอร์ม
  - `kind` เป็น `"activity" | "special"`
  - `activityId` รับ number, string ตัวเลข หรือ `""` (ว่าง → null)
  - refine: `kind = activity` → ต้องมี `activityId` ("กรุณาเลือกกิจกรรม" ที่ `activityId`) และ `kind = special` → `activityId` ต้องเป็น null ("รางวัลพิเศษต้องไม่ผูกกับกิจกรรม" ที่ `activityId`)
- `type AchievementRow = { id; name; detail: string | null; points: number; kind: "activity" | "special"; activityId: number | null; activityName: string | null }`
- `listAchievements(actor): Promise<AchievementRow[]>` (admin) เรียง `kind` (activity ก่อน), `activityName`, `name`
- `createAchievement(actor, input: unknown): Promise<{ id: number }>` ถ้ากิจกรรมไม่มีอยู่ → `VALIDATION "ไม่พบกิจกรรมที่เลือก"`
- `updateAchievement(actor, id, input: unknown): Promise<void>` ไม่พบ → `NOT_FOUND "ไม่พบ achievement"` ถ้า `kind` หรือ `activityId` เปลี่ยน และ achievement นี้มีแถวใน `point_transactions` หรือ `special_awards` → `CONFLICT "เปลี่ยนประเภทหรือกิจกรรมของ achievement ที่มีประวัติแต้มแล้วไม่ได้"` ส่วนการแก้ `points` มีผลกับรายการใหม่เท่านั้น
- `deleteAchievement(actor, id): Promise<void>` ถ้าเจอ `23503` → `CONFLICT "achievement นี้มีประวัติแต้มแล้ว ลบไม่ได้"`
- ลำดับการตรวจ: `assertAdmin` → validate → load → ตรวจกติกา → เขียน

- [ ] **Step 1: เขียน unit test ของ schema ที่ล้มก่อน**

```ts
const base = { name: " เข้าร่วมครบ ", detail: "", points: "50", kind: "activity", activityId: "3" };
test("coerces form strings", () => {
  expect(achievementInputSchema.parse(base)).toEqual({ name: "เข้าร่วมครบ", detail: null, points: 50, kind: "activity", activityId: 3 });
});
test("activity kind needs an activity; special must not have one", () => {
  expect(z.flattenError(achievementInputSchema.safeParse({ ...base, activityId: "" }).error!).fieldErrors.activityId).toEqual(["กรุณาเลือกกิจกรรม"]);
  expect(achievementInputSchema.safeParse({ ...base, kind: "special" }).success).toBe(false);
  expect(achievementInputSchema.parse({ ...base, kind: "special", activityId: "" })).toMatchObject({ activityId: null });
});
test("points must be a positive integer", () => {
  for (const points of ["0", "-1", "1.5", "abc", "100001"]) {
    expect(achievementInputSchema.safeParse({ ...base, points }).success).toBe(false);
  }
});
```

- [ ] **Step 2: เขียน integration test ที่ล้มก่อน**

```ts
let admin: Actor, mentor: Actor, activityId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const u = async (n: string) => (await db.query.users.findFirst({ where: eq(users.username, n) }))!;
  const sm = await u("demo-scrummaster"), m = await u("demo-mentor");
  admin = { id: sm.id, role: "scrum_master", teamId: null };
  mentor = { id: m.id, role: "mentor", teamId: m.teamId };
  activityId = (await db.query.activities.findFirst({ where: eq(activities.name, "Daily Scrum") }))!.id;
});
const input = () => ({ name: "ใหม่", detail: "", points: 30, kind: "activity", activityId });

test("non-admin is forbidden everywhere", async () => {
  const { id } = await createAchievement(admin, input());
  await expect(listAchievements(mentor)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(createAchievement(mentor, input())).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(updateAchievement(mentor, id, input())).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteAchievement(mentor, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
});
test("create, list with activity name, update points", async () => {
  const { id } = await createAchievement(admin, input());
  await updateAchievement(admin, id, { ...input(), points: 40 });
  expect((await listAchievements(admin)).find((a) => a.id === id)).toMatchObject({ points: 40, activityName: "Daily Scrum" });
});
test("unknown activity is rejected", async () => {
  await expect(createAchievement(admin, { ...input(), activityId: 999999 })).rejects.toMatchObject({ code: "VALIDATION", message: "ไม่พบกิจกรรมที่เลือก" });
});
test("achievement with ledger history cannot change kind or activity, nor be deleted", async () => {
  const used = (await db.query.achievements.findFirst({ where: eq(achievements.name, "ลงทะเบียนครบ") }))!; // มีประวัติจาก seed
  await expect(updateAchievement(admin, used.id, { name: used.name, detail: "", points: used.points, kind: "special", activityId: "" })).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(updateAchievement(admin, used.id, { name: used.name, detail: "", points: 999, kind: "activity", activityId: used.activityId })).resolves.toBeUndefined();
  await expect(deleteAchievement(admin, used.id)).rejects.toMatchObject({ code: "CONFLICT", message: "achievement นี้มีประวัติแต้มแล้ว ลบไม่ได้" });
});
test("unused achievement can be deleted; unknown id is NOT_FOUND", async () => {
  const { id } = await createAchievement(admin, input());
  await deleteAchievement(admin, id);
  await expect(deleteAchievement(admin, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
});
```


- [ ] **Step 3: รันให้ล้ม** → FAIL · **Step 4: Implement** · **Step 5: รันให้ผ่าน** `pnpm test && pnpm test:int`

---

### Task 7: หน้า `/admin/achievements` และ `/admin/special-awards`

**Files:** Create `src/app/(app)/admin/achievements/{page.tsx, achievement-form.tsx, add-achievement-button.tsx, achievement-row-actions.tsx, actions.ts}`, `src/app/(app)/admin/special-awards/{page.tsx, award-form.tsx, revoke-button.tsx, actions.ts}`, `e2e/achievements.spec.ts` · Modify `src/components/app-shell.tsx`

**Interfaces — Produces (actions, ทุกตัวผ่าน `runAction` และ validate argument ด้วย zod):**
- `createAchievementAction(prev, formData)`, `updateAchievementAction(id, prev, formData)`, `deleteAchievementAction(id)` → revalidate `/admin/achievements`, `/`
- `awardSpecialAction(prev, formData)` (`teamId`, `achievementId`), `revokeSpecialAction(id)` → revalidate `/admin/special-awards`, `/`
- ฟอร์มที่ส่งไม่ผ่านต้องคงค่าที่กรอกไว้ ใช้รูปแบบเดียวกับ `activity-form.tsx` (`withValues` + `key`)

เมนู admin (ต่อท้ายของเดิม): "จัดการ achievement" → `/admin/achievements`, "รางวัลพิเศษ" → `/admin/special-awards`

UI `/admin/achievements` (รูปแบบเดียวกับ `/admin/activities`):
- `<h1>` "จัดการ achievement"
- ตารางคอลัมน์ ชื่อ, ประเภท (`Badge` "กิจกรรม" / "รางวัลพิเศษ"), กิจกรรม (ชื่อหรือ "–"), แต้ม, action
- ปุ่ม "เพิ่ม achievement" เปิด Dialog ช่อง "ชื่อ achievement", "รายละเอียด", "แต้ม" (`type="number"`), "ประเภท" (select: กิจกรรม / รางวัลพิเศษ), "กิจกรรม" (select จาก `listActivities` disabled เมื่อประเภทเป็นรางวัลพิเศษ) และปุ่ม "บันทึก"
- ต่อแถว: "แก้ไข", "ลบ" (ยืนยันใน Dialog ปุ่ม "ยืนยันการลบ")

UI `/admin/special-awards`:
- `<h1>` "รางวัลพิเศษ"
- ฟอร์มด้านบน: select "ทีม" (จาก `listTeams`), select "รางวัล" (เฉพาะ achievement แบบ special แสดง `ชื่อ (N แต้ม)`) และปุ่ม "มอบรางวัล"
- ตารางประวัติคอลัมน์ วันที่ (`DD/MM/YYYY HH:MM` ตามเวลา Bangkok), ทีม, รางวัล, แต้ม, ผู้มอบ, สถานะ ("ใช้งาน" หรือ `Badge` "เพิกถอนแล้ว") และปุ่ม "เพิกถอน" (เฉพาะรายการที่ยังไม่ถูกเพิกถอน ยืนยันใน Dialog ปุ่ม "ยืนยันการเพิกถอน")

- [ ] **Step 1: เขียน E2E ที่ล้มก่อน `e2e/achievements.spec.ts`**

```ts
test("admin creates an activity achievement", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "จัดการ achievement" }).click();
  await page.getByRole("button", { name: "เพิ่ม achievement" }).click();
  await page.getByLabel("ชื่อ achievement").fill("ตรงเวลา E2E");
  await page.getByLabel("แต้ม").fill("40");
  await page.getByLabel("กิจกรรม").selectOption({ label: "Daily Scrum" });
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByRole("row", { name: /ตรงเวลา E2E/ })).toContainText("Daily Scrum");
});
test("admin awards and revokes a special award", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/special-awards");
  await page.getByLabel("ทีม").selectOption({ label: "มกุล 9" });
  await page.getByLabel("รางวัล").selectOption({ label: "ช่วยเหลือทีมอื่น (100 แต้ม)" });
  await page.getByRole("button", { name: "มอบรางวัล" }).click();
  const row = page.getByRole("row", { name: /มกุล 9.*ช่วยเหลือทีมอื่น/ });
  await row.getByRole("button", { name: "เพิกถอน" }).click();
  await page.getByRole("button", { name: "ยืนยันการเพิกถอน" }).click();
  await expect(row.getByText("เพิกถอนแล้ว")).toBeVisible();
});
test("mentor cannot open achievement or award admin", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/admin/achievements"))?.status()).toBe(404);
  expect((await page.goto("/admin/special-awards"))?.status()).toBe(404);
});
```

> ถ้าใช้ shadcn `Select` (ไม่ใช่ native `<select>`) ให้เปลี่ยน `selectOption` เป็นการคลิกเลือกตามรูปแบบที่ e2e ของ users ใช้ แต่ label ของช่องต้องตรงตามที่กำหนด

- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm lint && pnpm typecheck && pnpm test:e2e`

---

### Task 8: แต้มของทีมบนหน้า Home

**Files:** Modify `src/app/(app)/page.tsx` · Create `e2e/points.spec.ts`

**Interfaces — Consumes:** `getTeamPoints`, `listTeamAchievements`, `listTeams`, `canViewTeamPrivate`, `isAdmin`, `formatPoints`

พฤติกรรม (`searchParams.team`):
- ทีมที่แสดง: player/mentor ใช้ทีมของตัวเองเสมอ ไม่สนใจ `team` ส่วน admin และ product_owner ใช้ `team` ถ้าเป็น id ที่มีอยู่ ไม่อย่างนั้นใช้ทีมแรก โดยมีแถบลิงก์เลือกทีมเหมือนหน้า `/check-in` ถ้า player ไม่มีทีม ให้แสดง "คุณยังไม่มีทีม" และไม่แสดงส่วนแต้ม
- ก่อน render ต้องยืนยันด้วย `canViewTeamPrivate(user, teamId)`
- ส่วนแต้ม (ต่อจากคำทักทาย ก่อน "กิจกรรมวันนี้"):
  - `<h2>` "แต้มของทีม {ชื่อทีม}"
  - `<dl>` สองคู่ `<dt>ยอดคงเหลือ</dt><dd aria-label="ยอดคงเหลือ">{formatPoints(balance)}</dd>` และ `<dt>แต้มสะสม</dt><dd aria-label="แต้มสะสม">{formatPoints(earned)}</dd>`
  - `<h2>` "Achievement ของทีม" และตารางคอลัมน์ ชื่อ, รายละเอียด, จำนวน, แต้มที่ได้ (`formatPoints(earned)`)

- [ ] **Step 1: เขียน E2E ที่ล้มก่อน `e2e/points.spec.ts`** (seed: ทีม 0 = 260 แต้ม, ทีม 1 = 60, ทีม 0 มีผู้เล่น active 5 คน, `ลงทะเบียนเข้าค่าย` เปิดทั้งวัน และ achievement `ลงทะเบียนครบ` 100 แต้ม → +20 ต่อเช็กอิน)

```ts
test("player sees own team points and ignores ?team", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page.getByRole("heading", { name: "แต้มของทีม มกุล 0" })).toBeVisible();
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("260");
  await expect(page.getByLabel("แต้มสะสม")).toHaveText("260");
  await page.goto("/?team=999999");
  await expect(page.getByRole("heading", { name: "แต้มของทีม มกุล 0" })).toBeVisible();
});
test("mentor check-in raises the balance and cancel restores it", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  await page.goto("/check-in");
  const row = page.getByRole("region", { name: "ลงทะเบียนเข้าค่าย" }).getByRole("row", { name: /ผู้เล่นตัวอย่าง/ });
  await row.getByRole("button", { name: "เช็กอิน" }).click();
  await expect(row.getByRole("button", { name: "ยกเลิก" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("280");
  await page.goto("/check-in");
  await row.getByRole("button", { name: "ยกเลิก" }).click();
  await expect(row.getByRole("button", { name: "เช็กอิน" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("260");
});
test("product owner can switch teams", async ({ page }) => {
  await login(page, "demo-po");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "มกุล 1", exact: true }).click();
  await expect(page.getByRole("heading", { name: "แต้มของทีม มกุล 1" })).toBeVisible();
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("60");
});
```

> e2e ทุก spec ใช้ DB เดียวกันในรอบเดียว spec ที่มอบรางวัลให้ทีม 9 จะไม่กระทบตัวเลขของทีม 0/1

- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e`

---

### Task 9: เอกสาร

**Files:** Modify `AGENTS.md` (Plan line ใน Project Summary ให้อ้าง plan ของ slice 3 · Project Structure ให้ตรงกับไฟล์จริง) และ `docs/handoff.md` (ขั้นตอนถัดไป: slice 3 เสร็จ ถัดไปคือ plan ของ slice 4 ร้านค้า + คำขอใช้ไอเทม)

- [ ] แก้เฉพาะส่วนที่ระบุ ส่วนอื่นต้องเหมือนเดิมทุกตัวอักษร `AGENTS.md` ใช้ภาษาอังกฤษ `handoff.md` ใช้ภาษาไทย
