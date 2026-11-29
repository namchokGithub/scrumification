# Slice 5 — Leaderboard + รางวัลรายบุคคล Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** หน้า `/leaderboard` จัดอันดับทีมจากแต้มสะสม (`RANK()` ทีมแต้มเท่ากันได้อันดับเดียวกัน ไม่นับทีมที่ไม่มีผู้เล่น) และแสดงรางวัลรายบุคคล admin เปิด/ปิดการแสดง leaderboard ได้ (ปิดแล้วคนอื่นเห็นข้อความว่ายังไม่เปิด) admin จัดการรางวัลรายบุคคลและมอบให้ผู้เล่น หน้า Home แสดงอันดับของทีมเมื่อ leaderboard เปิด

**Architecture:** รูปแบบเดิม (service รับ actor, actions ผ่าน `runAction` + zod, หน้าเรียก require* เอง) อันดับคำนวณใน SQL ด้วย window function จาก `point_transactions` (ทุก kind ยกเว้น `purchase`) ค่าตั้งระบบเก็บใน `app_settings` (key/value jsonb)

**Tech Stack:** เหมือน slice 4 ไม่มี dependency ใหม่

**Spec:** `docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md` (หัวข้อ 6.7, 7, 8, 9, 11)

## Global Constraints

- ทำบน branch `main` **ห้าม commit, staging หรือเปลี่ยน branch**
- ไม่มี dependency ใหม่ · `service.ts`/`queries.ts`/`src/db/` ห้าม import `next/*`
- ทุกหน้าเรียก `requireUser()`/`requireAdmin()` เอง ทุก action ใช้ `runAction` และ validate ทุก argument ด้วย zod · service ตรวจสิทธิ์เอง ข้อความ error ภาษาไทยผ่าน `DomainError`
- แต้มสะสม = ผลรวม `amount` ทุก kind ยกเว้น `purchase` (นิยามเดียวกับ `getTeamPoints`) คำนวณใน SQL แสดงด้วย `formatPoints`
- ฟอร์มที่ส่งไม่ผ่านคงค่าที่กรอก (`withValues` + `key`) select ใช้ native `<select>` + `selectClass`
- FK `ON DELETE RESTRICT` · UI ภาษาไทย · seed เป็นข้อมูลสมมติ · ห้ามแก้ `legacy/`

## Review Focus

1. **ทีมแต้มเท่ากัน** → อันดับเดียวกัน และอันดับถัดไปข้ามตาม `RANK()` (เช่น 1, 2, 3, 4, 4, 6) (test ใน Task 3)
2. **ทีมที่ไม่มีผู้เล่น active** (สมาชิกถูกปิดใช้งานหมดหรือย้ายออก) → ไม่อยู่ในอันดับ (test ใน Task 3)
3. **leaderboard ปิดอยู่แต่ผู้เล่นเปิด `/leaderboard` ตรง หรือดูอันดับบน Home** → ไม่เห็นอันดับ ส่วน admin เห็นเสมอ (test ใน Task 6)
4. **มอบรางวัลรายบุคคลซ้ำคนเดิม หรือมอบให้คนที่ไม่ใช่ผู้เล่น** → ถูกปฏิเสธ (test ใน Task 4)
5. **ลบรางวัลที่มอบให้คนแล้ว** → ได้ข้อความให้ถอนการมอบก่อน ไม่ใช่ error 500 (test ใน Task 4)

---

## File Structure

```
src/db/schema.ts, schema.int.test.ts                 (แก้) individualAwards, userIndividualAwards, appSettings
drizzle/0004_*.sql
src/features/settings/service.ts, service.int.test.ts       getLeaderboardVisible, setLeaderboardVisible
src/features/leaderboard/queries.ts, queries.int.test.ts    listTeamRanking, getTeamRank
src/features/individual-awards/schema.ts, schema.test.ts
src/features/individual-awards/service.ts, service.int.test.ts
src/db/seed/data.ts, index.ts, seed.int.test.ts      (แก้)
src/app/(app)/leaderboard/                           page.tsx, visibility-toggle.tsx, actions.ts
src/app/(app)/admin/individual-awards/               page.tsx, award-form.tsx, add-award-button.tsx, award-row-actions.tsx, grant-form.tsx, revoke-grant-button.tsx, actions.ts
src/app/(app)/page.tsx                               (แก้) อันดับของทีม
src/components/app-shell.tsx                         (แก้) เมนู
e2e/leaderboard.spec.ts
```

---

### Task 1: Schema

**Files:** Modify `src/db/schema.ts`, `src/db/schema.int.test.ts` · Create `drizzle/0004_*.sql`

**Interfaces — Produces (`@/db/schema`):**
- `individualAwards` (`individual_awards`): `id`, `name` text not null, `detail` text null, `createdAt`, `updatedAt`
- `userIndividualAwards` (`user_individual_awards`): `id`, `userId` FK users, `individualAwardId` FK individual_awards, `awardedBy` FK users, `awardedAt` timestamptz not null · unique index `user_individual_awards_unique` บน `(user_id, individual_award_id)`
- `appSettings` (`app_settings`): `key` text primary key, `value` jsonb not null, `updatedAt` timestamptz default now

- [ ] **Step 1: test ที่ล้มก่อน**: มอบรางวัลเดียวกันให้ user เดิมซ้ำ → `pgError(/user_individual_awards_unique/)` · ลบ `individual_awards` ที่มีการมอบแล้ว → error FK (`pgError(/foreign key/)`) · `app_settings` insert แล้วอ่านค่า jsonb `true` กลับมาเป็น `true`
- [ ] **Step 2: รันให้ล้ม** · **Step 3:** schema + `pnpm db:generate && pnpm db:migrate` (ไฟล์ `0004_*` เดียว) · **Step 4:** `pnpm test:int` ผ่าน

---

### Task 2: Settings

**Files:** Create `src/features/settings/service.ts`, `service.int.test.ts`

**Interfaces — Produces:**
- `LEADERBOARD_VISIBLE = "leaderboard_visible"`
- `getLeaderboardVisible(exec?: Db | Tx): Promise<boolean>` → ค่าใน `app_settings` ถ้าไม่มีแถว = `false` (ปิดไว้ก่อนจนกว่า admin จะเปิด)
- `setLeaderboardVisible(actor: Actor, visible: boolean, opts?: { db?: Db | Tx }): Promise<void>` → `assertAdmin` · `typeof visible !== "boolean"` → `VALIDATION "ข้อมูลไม่ถูกต้อง"` · upsert (`onConflictDoUpdate`) ตั้ง `updatedAt`

- [ ] **Step 1: test ที่ล้มก่อน**: ไม่มีแถว → `false` · admin ตั้ง `true` แล้วอ่านได้ `true` ตั้ง `false` ซ้ำได้ (upsert) · mentor/PO → FORBIDDEN · `"true"` (string) → VALIDATION (ใช้ `truncateAll` หรือ `resetDemo` แล้วลบแถว setting ก่อน test ค่าเริ่มต้น)
- [ ] **Step 2–4:** ล้ม → implement → `pnpm test:int` ผ่าน

---

### Task 3: อันดับทีม

**Files:** Create `src/features/leaderboard/queries.ts`, `queries.int.test.ts`

**Interfaces — Produces:**
- `type TeamRanking = { teamId: number; name: string; color: string; imagePath: string; earned: string; rank: number }`
- `listTeamRanking(): Promise<TeamRanking[]>` → เฉพาะทีมที่มี user `role = 'player'` และ `is_active = true` อย่างน้อย 1 คน · `earned` = `COALESCE(SUM(amount) FILTER (WHERE kind <> 'purchase'), 0)::numeric(12,4)::text` · `rank` = `RANK() OVER (ORDER BY earned DESC)` (`mapWith(Number)`) · เรียง `rank`, `display_order`
  - เขียนเป็น CTE หรือ subquery ที่อ้างคอลัมน์ด้วยชื่อตารางเต็ม (ระวังปัญหา drizzle ไม่ใส่ชื่อตารางเมื่อไม่มี join ที่เจอใน slice 3)
- `getTeamRank(teamId: number): Promise<{ rank: number; total: number } | null>` → อันดับของทีมจาก `listTeamRanking` และจำนวนทีมที่ถูกจัดอันดับ ทีมที่ไม่ถูกจัดอันดับ → `null`

- [ ] **Step 1: test ที่ล้มก่อน** (`resetDemo` ด้วย `now` คงที่ หลัง slice 4 ยอดแต้มสะสม: ทีม 0 = 260, ทีม 1 = 60, ทีม 2 = 250.0001, ทีม 3 = 75, ทีม 4 = 60, ทีม 5–9 = 0)

```ts
test("ranks by earned points with RANK() ties, ignoring purchases", async () => {
  const r = await listTeamRanking();
  expect(r.map((t) => [t.name, t.rank, t.earned])).toEqual([
    ["มกุล 0", 1, "260.0000"], ["มกุล 2", 2, "250.0001"], ["มกุล 3", 3, "75.0000"],
    ["มกุล 1", 4, "60.0000"], ["มกุล 4", 4, "60.0000"],
    ["มกุล 5", 6, "0.0000"], ["มกุล 6", 6, "0.0000"], ["มกุล 7", 6, "0.0000"], ["มกุล 8", 6, "0.0000"], ["มกุล 9", 6, "0.0000"],
  ]);
});
test("teams without active players are not ranked", async () => {
  const t9 = (await listTeams())[9];
  await db.update(users).set({ isActive: false }).where(and(eq(users.teamId, t9.id), eq(users.role, "player")));
  expect((await listTeamRanking()).map((t) => t.name)).not.toContain("มกุล 9");
  expect(await getTeamRank(t9.id)).toBeNull();
});
test("getTeamRank returns rank and total", async () => {
  const t2 = (await listTeams())[2];
  expect(await getTeamRank(t2.id)).toEqual({ rank: 2, total: 10 });
});
```

- [ ] **Step 2–4:** ล้ม → implement → `pnpm test:int` ผ่าน

---

### Task 4: Service รางวัลรายบุคคล

**Files:** Create `src/features/individual-awards/schema.ts`, `schema.test.ts`, `service.ts`, `service.int.test.ts`

**Interfaces — Produces:**
- `individualAwardInputSchema`: `name` trim 1–200 ("กรุณากรอกชื่อรางวัล") · `detail` trim ≤1000 ว่าง → null
- `type IndividualAwardRow = { id; name; detail: string | null; grantCount: number }`
- `listIndividualAwards(actor)` (admin) เรียงชื่อ · `createIndividualAward(actor, input)` → `{ id }` · `updateIndividualAward(actor, id, input)` (ไม่พบ → `NOT_FOUND "ไม่พบรางวัล"`) · `deleteIndividualAward(actor, id)` (`23503` → `CONFLICT "รางวัลนี้มอบให้ผู้ใช้แล้ว ถอนการมอบก่อนจึงลบได้"`)
- `grantIndividualAward(actor, input: unknown, opts?: { now?: Date; db?: Db | Tx }): Promise<{ id }>` input `{ individualAwardId, userId }` (รับ string ตัวเลข) · `assertAdmin` → รางวัลไม่มี → `VALIDATION "ไม่พบรางวัลที่เลือก"` → user ไม่มี → `VALIDATION "ไม่พบผู้ใช้ที่เลือก"` → ไม่ใช่ `player` หรือ `isActive = false` → `VALIDATION "มอบรางวัลรายบุคคลได้เฉพาะผู้เล่นที่ใช้งานอยู่"` → insert ถ้าเจอ `23505` → `CONFLICT "ผู้เล่นคนนี้ได้รับรางวัลนี้แล้ว"`
- `revokeIndividualGrant(actor, grantId): Promise<void>` → `assertAdmin` → ลบแถว ถ้าไม่มี → `NOT_FOUND "ไม่พบการมอบรางวัล"`
- `type IndividualGrant = { id; awardName: string; awardDetail: string | null; userName: string; teamName: string | null; awardedAt: Date }`
- `listIndividualGrants(): Promise<IndividualGrant[]>` (ไม่ต้องใช้ actor ใช้บน leaderboard) เรียงชื่อรางวัล แล้ว `awardedAt`

- [ ] **Step 1: test ที่ล้มก่อน**
  - schema: trim / ค่าว่าง → null / ชื่อว่างได้ข้อความตาม Interfaces
  - service: non-admin → FORBIDDEN ทุกฟังก์ชันที่ต้องเป็น admin · สร้าง แก้ ลบ (ที่ยังไม่มีการมอบ) ได้ · มอบให้ `p0-1` แล้วมอบซ้ำ → CONFLICT · มอบให้ `mentor0` หรือผู้เล่นที่ถูกปิดใช้งาน → VALIDATION · ลบรางวัลที่มอบแล้ว → CONFLICT ข้อความตาม Interfaces · ถอนการมอบแล้วลบได้ · ถอนซ้ำ → NOT_FOUND · `listIndividualGrants` คืนชื่อรางวัล ผู้ได้รับ และชื่อทีม · `listIndividualAwards` มี `grantCount`
- [ ] **Step 2–4:** ล้ม → implement → `pnpm test && pnpm test:int` ผ่าน

---

### Task 5: Seed

**Files:** Modify `src/db/seed/data.ts`, `index.ts`, `seed.int.test.ts`

- ตั้ง `leaderboard_visible = true` ผ่าน `setLeaderboardVisible(adminActor, true, { db })`
- รางวัลรายบุคคล (`DEMO_INDIVIDUAL_AWARDS`): `ผู้นำยอดเยี่ยม` (`นำทีมได้โดดเด่นตลอดค่าย`), `นักแก้ปัญหา` (`แก้ปัญหาให้ทีมได้รวดเร็ว`), `ขวัญใจเพื่อน` (`เป็นที่รักของเพื่อนร่วมค่าย`)
- มอบผ่าน `grantIndividualAward`: `ผู้นำยอดเยี่ยม` → `p0-1`, `p2-1` · `นักแก้ปัญหา` → `p3-2` · `ขวัญใจเพื่อน` → `demo-player`

- [ ] **Step 1:** test seed คาด 3 รางวัล, 4 การมอบ และ `getLeaderboardVisible()` = `true` → ล้ม · **Step 2:** implement · **Step 3:** `pnpm test:int` และ `DEMO_RESET=true pnpm demo:reset` ผ่าน

---

### Task 6: หน้า `/leaderboard`, `/admin/individual-awards` และอันดับบน Home

**Files:** Create ไฟล์ใน `src/app/(app)/leaderboard/` และ `src/app/(app)/admin/individual-awards/` ตาม File Structure, `e2e/leaderboard.spec.ts` · Modify `src/app/(app)/page.tsx`, `src/components/app-shell.tsx`

**Actions** (ผ่าน `runAction`, zod ทุก argument):
- `setLeaderboardVisibleAction(visible: boolean)` → revalidate `/leaderboard`, `/`
- `createIndividualAwardAction(prev, formData)`, `updateIndividualAwardAction(id, prev, formData)`, `deleteIndividualAwardAction(id)`, `grantIndividualAwardAction(prev, formData)` (`individualAwardId`, `userId`), `revokeIndividualGrantAction(id)` → revalidate `/admin/individual-awards`, `/leaderboard`

เมนู: ทุก role "Leaderboard" → `/leaderboard` (ต่อจาก "ร้านค้า") · admin "รางวัลรายบุคคล" → `/admin/individual-awards`

`/leaderboard`:
- `requireUser()` · `visible = getLeaderboardVisible()` · ถ้า `!visible && !isAdmin(user)` → `<h1>` "Leaderboard" + ข้อความ "Leaderboard ยังไม่เปิดให้ดู" เท่านั้น
- admin เห็นสถานะ ("แสดงให้ทุกคนเห็นอยู่" / "ซ่อนอยู่ เห็นเฉพาะ admin") และปุ่ม "ซ่อน Leaderboard" / "แสดง Leaderboard"
- `<section aria-label="อันดับทีม">` ตาราง อันดับ, ทีม (รูป `object-contain` ขนาดเล็ก + จุดสีทีม + ชื่อ), แต้มสะสม (`formatPoints`)
- `<section aria-label="รางวัลรายบุคคล">` ตาราง รางวัล, ผู้ได้รับ, ทีม (ไม่มีทีม → "–") ว่าง → "ยังไม่มีรางวัลรายบุคคล"

`/admin/individual-awards`:
- `<h1>` "รางวัลรายบุคคล" · ปุ่ม "เพิ่มรางวัล" (Dialog ช่อง "ชื่อรางวัล", "รายละเอียด", ปุ่ม "บันทึก") · ตารางรางวัล ชื่อ, รายละเอียด, จำนวนผู้ได้รับ, action ("แก้ไข", "ลบ" + "ยืนยันการลบ")
- `<section aria-label="มอบรางวัล">` ฟอร์ม select "รางวัล", select "ผู้เล่น" (ผู้เล่น active ทั้งหมด แสดง `ชื่อ (ทีม)` เรียงตามทีมแล้วชื่อ ใช้ `listUsers` ไม่ได้เพราะเป็นของ admin users ให้เพิ่ม query `listActivePlayers()` ใน `src/features/individual-awards/service.ts` ที่ต้องเป็น admin) ปุ่ม "มอบรางวัล" · ตารางการมอบ รางวัล, ผู้ได้รับ, ทีม, วันที่ (`DD/MM/YYYY` Bangkok), ปุ่ม "ถอน" (ยืนยันใน Dialog ปุ่ม "ยืนยันการถอน")

Home: ถ้ามีทีมที่แสดง และ (`visible` หรือ `isAdmin(user)`) และ `getTeamRank` ไม่เป็น null → ในส่วนแต้มเพิ่ม `<dt>อันดับ</dt><dd aria-label="อันดับ">{rank}/{total}</dd>`

- [ ] **Step 1: E2E ที่ล้มก่อน `e2e/leaderboard.spec.ts`** (seed: leaderboard เปิด อันดับ 1 = มกุล 0, มกุล 1 และ 4 เสมอกันอันดับ 4)

```ts
test("everyone sees team ranking with ties and individual awards", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await expect(page.getByLabel("อันดับ")).toHaveText("1/10");
  await page.getByRole("link", { name: "Leaderboard" }).click();
  const ranking = page.getByRole("region", { name: "อันดับทีม" });
  await expect(ranking.getByRole("row", { name: /มกุล 0/ })).toContainText("1");
  await expect(ranking.getByRole("row", { name: /มกุล 1/ }).getByRole("cell").first()).toHaveText("4");
  await expect(ranking.getByRole("row", { name: /มกุล 4/ }).getByRole("cell").first()).toHaveText("4");
  await expect(page.getByRole("region", { name: "รางวัลรายบุคคล" })).toContainText("ขวัญใจเพื่อน");
});
test("admin hides the leaderboard; players then see it closed and no rank on Home", async ({ page, browser }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/leaderboard");
  await page.getByRole("button", { name: "ซ่อน Leaderboard" }).click();
  await expect(page.getByText("ซ่อนอยู่ เห็นเฉพาะ admin")).toBeVisible();
  await expect(page.getByRole("region", { name: "อันดับทีม" })).toBeVisible(); // admin still sees it
  const player = await browser.newPage();
  await login(player, "demo-player");
  await expect(player.getByLabel("ยอดคงเหลือ")).toBeVisible();
  await expect(player.getByLabel("อันดับ")).toHaveCount(0);
  await player.goto("/leaderboard");
  await expect(player.getByText("Leaderboard ยังไม่เปิดให้ดู")).toBeVisible();
  await expect(player.getByRole("region", { name: "อันดับทีม" })).toHaveCount(0);
  await page.getByRole("button", { name: "แสดง Leaderboard" }).click(); // restore for other specs
  await expect(page.getByText("แสดงให้ทุกคนเห็นอยู่")).toBeVisible();
});
test("admin grants an individual award; duplicate grant is refused", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "รางวัลรายบุคคล" }).click();
  const grant = page.getByRole("region", { name: "มอบรางวัล" });
  await grant.getByLabel("รางวัล").selectOption({ label: "ขวัญใจเพื่อน" });
  await grant.getByLabel("ผู้เล่น").selectOption({ label: "ผู้เล่นตัวอย่าง (มกุล 0)" });
  await grant.getByRole("button", { name: "มอบรางวัล" }).click();
  await expect(page.getByText("ผู้เล่นคนนี้ได้รับรางวัลนี้แล้ว")).toBeVisible();
});
test("mentor cannot open individual award admin", async ({ page }) => {
  await login(page, "demo-mentor");
  await expect(page).toHaveURL("/");
  expect((await page.goto("/admin/individual-awards"))?.status()).toBe(404);
});
```

- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e` ผ่าน

---

### Task 7: เอกสาร

**Files:** Modify `AGENTS.md` (Plan line เพิ่ม plan ของ slice 5 · Project Structure ตามไฟล์จริง) และ `docs/handoff.md` (slice 5 เสร็จ ถัดไป slice 6: หน้า admin ที่เหลือ + report + import CSV)

- [ ] แก้เฉพาะส่วนที่ระบุ ส่วนอื่นต้องเหมือนเดิมทุกตัวอักษร
