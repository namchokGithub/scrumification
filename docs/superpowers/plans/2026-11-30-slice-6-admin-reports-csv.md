# Slice 6 — หน้า admin ที่เหลือ + report + import CSV Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** admin แก้ข้อมูลทีม (ชื่อ, สี, รูป) ได้ · admin และ Product Owner ดู report การเช็กอิน (ตามช่วงวันที่และทีม) และ report achievement ต่อทีมได้ · admin import ผู้เล่นจากไฟล์ CSV แบบ all-or-nothing พร้อมรายการข้อผิดพลาดตามเลขแถว

**Architecture:** รูปแบบเดิม การ parse CSV ใช้ `csv-parse/sync` (อนุมัติแล้ว) ในฟังก์ชันล้วนที่ทดสอบได้ไม่ต้องใช้ DB แล้ว service ตรวจซ้ำกับ DB และ insert ทั้งหมดใน transaction เดียว report เป็น query อ่านอย่างเดียวที่ตรวจ `canViewReports`

**Tech Stack:** เหมือน slice 5 + `csv-parse@7.0.3` (dependency, ใช้ฝั่ง server เท่านั้น)

**Spec:** `docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md` (หัวข้อ 7, 9 รวม "Import CSV", 10)

## Global Constraints

- ทำบน branch `main` **ห้าม commit, staging หรือเปลี่ยน branch**
- dependency ใหม่เฉพาะ `csv-parse@7.0.3` (เวอร์ชันตรงตัว) ห้ามเพิ่มตัวอื่น
- `service.ts`/`queries.ts`/`src/db/` ห้าม import `next/*` · ทุกหน้าเรียก require* เอง · ทุก action ใช้ `runAction` และ zod ทุก argument · service ตรวจสิทธิ์เอง ข้อความ error ภาษาไทยผ่าน `DomainError`
- วันที่/เวลาแสดงตาม Asia/Bangkok (`DD/MM/YYYY`, `HH:MM`) · แต้มแสดงด้วย `formatPoints`
- **report ต้องเปิดให้ Product Owner (อ่านอย่างเดียว) ตาม spec หัวข้อ 7** จึงย้าย route จาก `/admin/reports/*` ใน spec ไปไว้ที่ `/reports/*` (ใต้ `/admin` ใช้ `requireAdmin` ซึ่ง PO เข้าไม่ได้)
- UI ภาษาไทย · FK RESTRICT · ห้ามแก้ `legacy/` · ห้ามใส่ข้อมูลจริงในไฟล์ test/fixture

## Review Focus

1. **CSV ที่มีบางแถวผิด** → ไม่มีผู้ใช้ถูกสร้างเลยสักคน และเห็นข้อผิดพลาดทุกแถวพร้อมเลขแถวตามไฟล์ (นับ header ด้วยถ้ามี) (test ใน Task 1, 2)
2. **username ซ้ำทั้งในไฟล์เดียวกัน (ต่างตัวพิมพ์/ช่องว่าง) และซ้ำกับใน DB** → ถูกจับทั้งสองแบบ (test ใน Task 1, 2)
3. **ไฟล์จาก Excel ที่มี BOM, ค่าที่มี comma อยู่ในเครื่องหมายคำพูด, บรรทัดว่าง, ไม่มีคอลัมน์ code/team** → import ได้ถูกต้อง (test ใน Task 1)
4. **ผู้เล่นหรือพี่เลี้ยงเปิด `/reports/*`** → 404 ส่วน PO เปิดได้ (test ใน Task 4, 5)
5. **แก้ชื่อทีมให้ซ้ำกับทีมอื่น หรือใส่สี/รูปที่ไม่อยู่ในรายการ** → ถูกปฏิเสธ (test ใน Task 3)

---

## File Structure

```
package.json                                  (แก้) csv-parse
src/features/users/csv.ts, csv.test.ts        parseUserCsv (ฟังก์ชันล้วน)
src/features/users/service.ts, service.int.test.ts   (แก้) importUsersCsv
src/features/teams/service.ts, service.int.test.ts   listTeamsForAdmin, updateTeam, TEAM_IMAGES
src/features/reports/queries.ts, queries.int.test.ts activityReport, achievementReport
src/lib/permissions.ts                        (มีแล้ว) canViewReports
src/app/(app)/admin/users/import-csv-button.tsx, actions.ts, page.tsx   (แก้/เพิ่ม)
src/app/(app)/admin/teams/                    page.tsx, team-form.tsx, actions.ts
src/app/(app)/reports/layout.tsx              ตรวจ canViewReports
src/app/(app)/reports/activities/page.tsx, reports/achievements/page.tsx
src/components/app-shell.tsx                  (แก้) เมนู
e2e/csv-import.spec.ts, e2e/reports.spec.ts, e2e/admin-teams.spec.ts
```

---

### Task 1: Parse และ validate CSV (ฟังก์ชันล้วน)

**Files:** Modify `package.json` (`pnpm add csv-parse@7.0.3`) · Create `src/features/users/csv.ts`, `csv.test.ts`

**Interfaces — Produces:**
- `MAX_IMPORT_ROWS = 200` · `MAX_IMPORT_BYTES = 200_000`
- `type CsvRowError = { row: number; message: string }` (row = เลขบรรทัดในไฟล์ เริ่ม 1)
- `type ImportCandidate = { row: number; name: string; username: string; password: string; position: string | null; teamId: number | null }`
- `parseUserCsv(text: string, teams: { id: number; name: string; displayOrder: number }[]): { ok: true; rows: ImportCandidate[] } | { ok: false; errors: CsvRowError[] }`
  - parse ด้วย `parse(text, { bom: true, relax_column_count: true, skip_empty_lines: true, trim: true })` ถ้า parse ไม่ได้ → `[{ row: 0, message: "อ่านไฟล์ CSV ไม่ได้" }]`
  - header: ถ้า cell แรกของบรรทัดแรก lowercase เท่ากับ `name` ให้ข้ามบรรทัดนั้น
  - ไม่มีแถวข้อมูล → `[{ row: 0, message: "ไม่มีข้อมูลในไฟล์" }]` · เกิน `MAX_IMPORT_ROWS` → `[{ row: 0, message: "นำเข้าได้ครั้งละไม่เกิน 200 คน" }]`
  - ต่อแถว: ต้องมี 3–5 คอลัมน์ ("ต้องมี 3–5 คอลัมน์: name, username, password, code, team") · validate ด้วย `createUserSchema` (`role: "player"`, `position = code`, `teamId` ที่ resolve แล้ว) แล้วแปลง zod issue แรกของแถวเป็นข้อความ (`"{ข้อความ zod}"`) · `team` ว่าง → null · ตัวเลข 0–9 → ทีมที่ `displayOrder` ตรง · ไม่อย่างนั้นเทียบกับชื่อทีม (trim) · ไม่พบ → "ไม่พบทีม {ค่า}"
  - username ซ้ำในไฟล์ (หลัง normalize) → แถวที่ซ้ำได้ "ชื่อผู้ใช้ {u} ซ้ำกับแถว {n}"
  - รวบรวมข้อผิดพลาดของทุกแถวก่อนคืน (หนึ่งข้อความต่อแถว เอาอันแรกที่เจอ)

- [ ] **Step 1: unit test ที่ล้มก่อน (`csv.test.ts`)** — ใช้ทีมสมมติ `[{ id: 11, name: "มกุล 0", displayOrder: 0 }, { id: 12, name: "มกุล 1", displayOrder: 1 }]`

```ts
test("header, BOM, quoted comma, blank line and optional columns", () => {
  const csv = "﻿name,username,password,code,team\n\"สมชาย, ใจดี\",somchai,password1,ประธานมกุล,0\n\nสมหญิง,Somying ,password2\n";
  expect(parseUserCsv(csv, teams)).toEqual({ ok: true, rows: [
    { row: 2, name: "สมชาย, ใจดี", username: "somchai", password: "password1", position: "ประธานมกุล", teamId: 11 },
    { row: 4, name: "สมหญิง", username: "somying", password: "password2", position: null, teamId: null },
  ] });
});
test("team by name or number; unknown team is an error", () => {
  const r = parseUserCsv("a,u1,password1,,มกุล 1\nb,u2,password1,,7\n", teams);
  expect(r).toEqual({ ok: false, errors: [{ row: 2, message: "ไม่พบทีม 7" }] });
});
test("all row errors are collected with file line numbers", () => {
  const csv = "name,username,password\nก,ab,password1\nข,okuser,short\n,valid1,password1\nง,good,password1,x,0,extra\n";
  const r = parseUserCsv(csv, teams);
  expect(r.ok).toBe(false);
  expect((r as { errors: CsvRowError[] }).errors.map((e) => e.row)).toEqual([2, 3, 4, 5]);
});
test("duplicate usernames inside the file (case/space-insensitive)", () => {
  const r = parseUserCsv("a,dup,password1\nb, DUP ,password1\n", teams);
  expect(r).toEqual({ ok: false, errors: [{ row: 2, message: "ชื่อผู้ใช้ dup ซ้ำกับแถว 1" }] });
});
test("empty file and too many rows", () => {
  expect(parseUserCsv("name,username,password\n", teams)).toEqual({ ok: false, errors: [{ row: 0, message: "ไม่มีข้อมูลในไฟล์" }] });
  const many = Array.from({ length: 201 }, (_, i) => `n${i},user${i},password1`).join("\n");
  expect(parseUserCsv(many, teams)).toEqual({ ok: false, errors: [{ row: 0, message: "นำเข้าได้ครั้งละไม่เกิน 200 คน" }] });
});
```

- [ ] **Step 2–4:** ล้ม → implement → `pnpm test` ผ่าน

---

### Task 2: `importUsersCsv` service

**Files:** Modify `src/features/users/service.ts`, `service.int.test.ts` · Modify `src/lib/errors.ts` (เพิ่ม error class)

**Interfaces — Produces:**
- `class CsvImportError extends DomainError` (`code = "VALIDATION"`, `message = "ไฟล์มีข้อผิดพลาด {n} แถว"` หรือข้อความ row 0 ถ้าเป็นปัญหาทั้งไฟล์) มี `errors: CsvRowError[]`
- `importUsersCsv(actor: Actor, csvText: string): Promise<{ created: number }>`
  - `assertAdmin` → ถ้า `Buffer.byteLength(csvText) > MAX_IMPORT_BYTES` → `CsvImportError([{ row: 0, message: "ไฟล์ใหญ่เกินไป (สูงสุด 200 KB)" }])`
  - `parseUserCsv(csvText, listTeams())` ถ้าไม่ ok → `CsvImportError(errors)`
  - ตรวจ username ที่มีอยู่แล้วใน DB (query เดียว `inArray`) → แต่ละแถวที่ชน "ชื่อผู้ใช้ {u} มีอยู่ในระบบแล้ว" → `CsvImportError`
  - hash รหัสผ่านทุกแถว แล้ว insert ทั้งหมดใน `db.transaction` (role `player`) ถ้าเจอ `23505` ระหว่าง insert (race) → `CsvImportError([{ row: 0, message: "มีชื่อผู้ใช้ซ้ำกับที่เพิ่งสร้าง กรุณาลองใหม่" }])`

- [ ] **Step 1: integration test ที่ล้มก่อน**: non-admin → FORBIDDEN · import 2 แถวสำเร็จ → `{ created: 2 }` และ `verifyCredentials(username, password)` ใช้ได้ · มีแถวที่ username ชน `p0-1` → CsvImportError และ**ไม่มี**ผู้ใช้ใหม่ถูกสร้าง (นับ users ก่อน/หลังเท่ากัน) · `errors` มีเลขแถวที่ถูกต้อง · ไฟล์ใหญ่เกิน → CsvImportError row 0
- [ ] **Step 2–4:** ล้ม → implement → `pnpm test:int` ผ่าน

---

### Task 3: แก้ข้อมูลทีม

**Files:** Create `src/features/teams/service.ts`, `service.int.test.ts`

**Interfaces — Produces:**
- `TEAM_IMAGES = ["/images/teams/cluster0.png", …, "/images/teams/cluster9.png"]` (10 ค่า)
- `TEAM_COLORS` ใช้รายการเดียวกับ seed (`src/db/seed/data.ts` export อยู่แล้ว) เป็นตัวเลือกสี และยอมรับค่า hex `#RRGGBB` ใดก็ได้
- `teamInputSchema`: `name` trim 1–50 ("กรุณากรอกชื่อทีม") · `color` ต้องตรง `/^#[0-9a-fA-F]{6}$/` ("สีไม่ถูกต้อง") แปลงเป็นตัวพิมพ์เล็ก · `imagePath` ต้องอยู่ใน `TEAM_IMAGES` ("กรุณาเลือกรูปทีม")
- `updateTeam(actor, id, input: unknown): Promise<void>` → `assertAdmin` → validate → ไม่พบ → `NOT_FOUND "ไม่พบทีม"` → update ถ้า `23505` → `CONFLICT "มีทีมชื่อนี้แล้ว"`
- ไม่มีการสร้าง/ลบทีม (10 ทีมตายตัวตาม design)

- [ ] **Step 1: test ที่ล้มก่อน**: non-admin → FORBIDDEN · แก้ชื่อ/สี/รูปสำเร็จ (สีถูกแปลงเป็นตัวเล็ก) · ชื่อซ้ำกับ "มกุล 1" → CONFLICT · สี `red` → ZodError · รูป `/etc/passwd` → ZodError · id ไม่มี → NOT_FOUND
- [ ] **Step 2–4:** ล้ม → implement → `pnpm test:int` ผ่าน

---

### Task 4: Report queries

**Files:** Create `src/features/reports/queries.ts`, `queries.int.test.ts`

**Interfaces — Produces:**
- `type ActivityReportRow = { checkInId; checkinDate: string; activityName; playerName; teamName; checkedInByName; checkedInAt: Date; cancelled: boolean }`
- `activityReport(actor, input: unknown): Promise<ActivityReportRow[]>` → `canViewReports` ไม่ผ่าน → `FORBIDDEN "คุณไม่มีสิทธิ์ดูรายงาน"` · input `{ from: YYYY-MM-DD, to: YYYY-MM-DD, teamId?: number | null }` (zod, วันที่จริง, `from <= to` "วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม", ช่วงไม่เกิน 62 วัน "เลือกช่วงได้ไม่เกิน 62 วัน") · รวมเช็กอินที่ยกเลิกแล้ว (`cancelled = cancelled_at IS NOT NULL`) · ทีมของผู้เล่นตามทีมปัจจุบัน · เรียง `checkinDate desc`, ชื่อกิจกรรม, ชื่อทีม, ชื่อผู้เล่น · จำกัด 2000 แถว
- `type AchievementReportRow = { teamId; teamName; achievementId; achievementName; kind; count: number; earned: string }`
- `achievementReport(actor, teamId?: number | null): Promise<AchievementReportRow[]>` → `canViewReports` · ทุกทีม × ทุก achievement (ใช้ `listTeamAchievements` ต่อทีม หรือ query เดียวที่ให้ผลเท่ากัน) · กรองทีมได้ · เรียงทีมตาม `displayOrder` แล้วลำดับ achievement เดียวกับ `listTeamAchievements`

- [ ] **Step 1: test ที่ล้มก่อน**: player/mentor → FORBIDDEN, PO และ admin ได้ · activityReport ช่วงเมื่อวานถึงวันนี้ (seed `now` คงที่) คืน 15 แถวของเช็กอินเมื่อวาน · หลังยกเลิกเช็กอินหนึ่งรายการ แถวนั้นยังอยู่และ `cancelled = true` · กรอง `teamId` ทีม 0 ได้ 3 แถว · `from > to` และช่วง 63 วัน → ZodError · achievementReport ทีม 0 แถว "ลงทะเบียนครบ" `count 3, earned "60.0000"` และจำนวนแถวทั้งหมด = 10 × 5
- [ ] **Step 2–4:** ล้ม → implement → `pnpm test:int` ผ่าน

---

### Task 5: UI

**Files:** ตาม File Structure · e2e 3 ไฟล์

**Actions** (ผ่าน `runAction`, zod ทุก argument):
- `importUsersCsvAction(prev, formData)` → อ่าน `file` (`File`, ต้องมี, `.csv` หรือ `text/csv`, ≤ `MAX_IMPORT_BYTES` ไม่อย่างนั้นคืน error) → `importUsersCsv(actor, await file.text())` → สำเร็จ `{ ok: true, data: { created } }` · `CsvImportError` → `{ ok: false, error: e.message, fieldErrors: { csv: e.errors.map((x) => x.row ? \`แถว ${x.row}: ${x.message}\` : x.message) } }` → revalidate `/admin/users`
- `updateTeamAction(id, prev, formData)` (`name`, `color`, `imagePath`) → revalidate `/admin/teams`, `/teams`, `/leaderboard`, `/`

เมนู: admin "จัดการทีม" → `/admin/teams` · admin และ PO "รายงาน" → `/reports/activities`

`/admin/users`: ปุ่ม "นำเข้า CSV" เปิด Dialog: คำอธิบาย "คอลัมน์: name, username, password, code, team (code และ team ไม่บังคับ) ผู้ใช้ทุกคนเป็นผู้เล่น" · `<input type="file" accept=".csv,text/csv">` label "ไฟล์ CSV" · ปุ่ม "นำเข้า" · สำเร็จ toast "นำเข้าผู้ใช้ {n} คนแล้ว" และปิด · ล้มเหลวแสดงรายการข้อผิดพลาด (`<ul aria-label="ข้อผิดพลาด">`)

`/admin/teams`: `<h1>` "จัดการทีม" · ตาราง รูป, ชื่อ, สี (จุดสี + ค่า hex), ปุ่ม "แก้ไข" → Dialog ช่อง "ชื่อทีม", "สี" (`type="color"`), "รูปทีม" (select ของ `cluster0`–`cluster9` แสดงตัวอย่างรูปที่เลือก) ปุ่ม "บันทึก"

`/reports/*`: `layout.tsx` เรียก `requireUser()` แล้ว `notFound()` ถ้า `!canViewReports` · แถบลิงก์ "การเช็กอิน" / "Achievement" · **การเช็กอิน**: ฟอร์ม GET ช่อง "ตั้งแต่", "ถึง" (`type="date"` ค่าเริ่มต้นวันนี้ตามเวลาไทย), "ทีม" (ทุกทีม / แต่ละทีม), ปุ่ม "ดูรายงาน" · ตาราง วันที่, กิจกรรม, ผู้เล่น, ทีม, ผู้เช็กอินให้, เวลา, สถานะ ("ปกติ" / Badge "ยกเลิกแล้ว") · input ไม่ถูกต้องแสดงข้อความ error แทนตาราง · ไม่มีข้อมูล → "ไม่มีข้อมูลในช่วงนี้" · **Achievement**: ตัวเลือกทีม (GET) · ตาราง ทีม, achievement, ประเภท, จำนวน, แต้มที่ได้

- [ ] **Step 1: E2E ที่ล้มก่อน**
  - `csv-import.spec.ts`: admin อัปโหลดไฟล์ (สร้างด้วย `page.setInputFiles({ name, mimeType: "text/csv", buffer })`) ที่มี 2 แถวถูก → toast "นำเข้าผู้ใช้ 2 คนแล้ว" และแถวใหม่ปรากฏในตาราง · ไฟล์ที่แถว 2 ชน username `p0-1` → เห็น "แถว 2: ชื่อผู้ใช้ p0-1 มีอยู่ในระบบแล้ว" และผู้ใช้แถวอื่นในไฟล์นั้นไม่ปรากฏในตาราง
  - `reports.spec.ts`: PO คลิก "รายงาน" เห็นตารางการเช็กอินของเมื่อวานเมื่อเลือกช่วงเมื่อวาน (15 แถว + header) · หน้า Achievement กรองทีม "มกุล 0" เห็นแถว "ลงทะเบียนครบ" · demo-player เปิด `/reports/activities` → 404
  - `admin-teams.spec.ts`: admin แก้ชื่อ "มกุล 9" เป็น "มกุล 9 E2E" แล้วเห็นในตารางและใน `/teams` · แก้ให้ซ้ำ "มกุล 1" → เห็น "มีทีมชื่อนี้แล้ว" · **คืนชื่อเดิมตอนจบ** (spec อื่นอ้างชื่อ "มกุล 9")
- [ ] **Step 2–4:** ล้ม → implement → `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e` ผ่าน

---

### Task 6: เอกสาร

**Files:** Modify `AGENTS.md` (Plan line + Project Structure + Tech Stack: เพิ่ม `csv-parse` ใน Dependency ที่ใช้) และ `docs/handoff.md` (slice 6 เสร็จ ถัดไป slice 7 Kanban + works) และ design doc หัวข้อ 9 เติมหมายเหตุว่า report ย้ายไป `/reports/*` เพื่อให้ PO เข้าได้

- [ ] แก้เฉพาะส่วนที่ระบุ
