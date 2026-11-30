# Slice 7 — Kanban + Works Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** admin จัดการรายชื่องาน (`works`) ได้ และทุก role เปิดหน้า `/kanban` ที่เป็น UI ตัวอย่างเหมือนระบบเดิม (คอลัมน์ Todo / Doing / Done พร้อมการ์ดตัวอย่าง ไม่อ่านหรือเขียน DB)

**Architecture:** รูปแบบเดิม (service รับ actor, actions ผ่าน `runAction` + zod, หน้าเรียก require* เอง) Kanban เป็น Server Component ที่ render ข้อมูลตัวอย่างคงที่จากไฟล์ในโค้ด ระบบเดิมไม่มี script ลากวาง (Muuri ไม่ถูกโหลด) จึงไม่ทำการลาก

**Tech Stack:** เหมือน slice 6 ไม่มี dependency ใหม่

**Spec:** `docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md` (หัวข้อ 2 Non-goals: ไม่ทำ `work_assign`/Kanban ที่บันทึกจริง, 6.8, 8, 9)

## Global Constraints

- ทำบน branch `main` **ห้าม commit, staging หรือเปลี่ยน branch** · ไม่มี dependency ใหม่
- `service.ts`/`src/db/` ห้าม import `next/*` · หน้าเรียก require* เอง · action ใช้ `runAction` + zod ทุก argument · service ตรวจสิทธิ์เอง
- การ์ดตัวอย่างใน Kanban ใช้ข้อมูลสมมติเท่านั้น (ระบบเดิมมีชื่อคนจริงในการ์ด ห้าม copy)
- UI ภาษาไทย (หัวคอลัมน์ Todo / Doing / Done คงไว้ตามระบบเดิม) · ห้ามแก้ `legacy/`

## Review Focus

1. **non-admin เรียก action ของ works ตรง** → FORBIDDEN (test ใน Task 1)
2. **ชื่องานว่างหรือมีแต่ช่องว่าง / ยาวเกิน** → ถูกปฏิเสธพร้อมข้อความภาษาไทย (test ใน Task 1)
3. **ผู้ใช้ทุก role เปิด `/kanban` ได้ แต่ไม่มีปุ่มที่ทำงานจริงหลอกให้คิดว่าบันทึกได้** (test ใน Task 2)

---

### Task 1: Schema และ service ของ works

**Files:** Modify `src/db/schema.ts`, `src/db/schema.int.test.ts`, `src/db/seed/data.ts`, `src/db/seed/index.ts`, `src/db/seed/seed.int.test.ts` · Create `drizzle/0005_*.sql`, `src/features/works/schema.ts`, `schema.test.ts`, `service.ts`, `service.int.test.ts`

**Interfaces — Produces:**
- `works` (`works`): `id`, `name` text not null, `createdAt`, `updatedAt` · `CHECK works_name_not_blank`: `length(trim(name)) > 0`
- `workInputSchema`: `name` trim 1–255 ("กรุณากรอกชื่องาน" / "ชื่องานยาวเกิน 255 ตัวอักษร")
- `type WorkRow = { id: number; name: string }`
- `listWorks(actor)` (admin) เรียงชื่อ · `createWork(actor, input)` → `{ id }` · `updateWork(actor, id, input)` (ไม่พบ → `NOT_FOUND "ไม่พบงาน"`) · `deleteWork(actor, id)` (ไม่พบ → NOT_FOUND)
- seed `DEMO_WORKS`: `ระบบทำข้อสอบออนไลน์`, `ระบบจองห้องประชุม`, `ระบบยืมคืนอุปกรณ์`, `เว็บไซต์ประชาสัมพันธ์ค่าย`

- [ ] **Step 1: test ที่ล้มก่อน**: schema — insert ชื่อ `"   "` → `pgError(/works_name_not_blank/)` · zod — trim, ว่าง/ยาวเกินได้ข้อความตาม Interfaces · service — mentor/PO → FORBIDDEN ทุกฟังก์ชัน, admin สร้าง/แก้/ลบ/list ได้, id ไม่มี → NOT_FOUND · seed — `works` มี 4 แถว
- [ ] **Step 2:** รันให้ล้ม · **Step 3:** schema + `pnpm db:generate && pnpm db:migrate` (ไฟล์ `0005_*` เดียว) + implement · **Step 4:** `pnpm test && pnpm test:int` ผ่าน และ `DEMO_RESET=true pnpm demo:reset`

---

### Task 2: หน้า `/admin/works` และ `/kanban`

**Files:** Create `src/app/(app)/admin/works/{page.tsx, work-form.tsx, add-work-button.tsx, work-row-actions.tsx, actions.ts}`, `src/app/(app)/kanban/{page.tsx, sample-board.ts}`, `e2e/kanban-works.spec.ts` · Move `src/app/(app)/admin/individual-awards/confirm-button.tsx` → `src/components/confirm-button.tsx` (ใช้ร่วม และปรับ import เดิม) · Modify `src/components/app-shell.tsx`

**Actions:** `createWorkAction(prev, formData)`, `updateWorkAction(id, prev, formData)`, `deleteWorkAction(id)` (zod ทุก argument, `withValues` + `key`) → revalidate `/admin/works`

เมนู: ทุก role "Kanban" → `/kanban` (ท้ายเมนูผู้เล่น) · admin "จัดการงาน" → `/admin/works`

`/admin/works`: `<h1>` "จัดการงาน" · ปุ่ม "เพิ่มงาน" (Dialog ช่อง "ชื่องาน", ปุ่ม "บันทึก") · ตาราง ชื่องาน, action ("แก้ไข", "ลบ" ผ่าน `ConfirmButton` ปุ่ม "ยืนยันการลบ") · ไม่มีงาน → "ยังไม่มีงาน"

`/kanban`: `requireUser()` · `<h1>` "Kanban" · คำอธิบายสั้น "บอร์ดตัวอย่างสำหรับดูขั้นตอนการทำงาน ยังไม่บันทึกข้อมูล" · 3 คอลัมน์ `<section aria-label="Todo" | "Doing" | "Done">` แต่ละคอลัมน์มีหัวและจำนวนการ์ด · การ์ด (`<article>`) มีหัว `Item #N`, เนื้อหาสั้น และชื่อผู้รับผิดชอบสมมติ · ข้อมูลตัวอย่างใน `sample-board.ts` (Todo 3 ใบ, Doing 3 ใบ, Done 2 ใบ ใช้ชื่องานจากรายการตัวอย่างและชื่อสมมติ) · ไม่มีปุ่มหรือเมนูที่ทำงานไม่ได้ (ไม่ใส่ dropdown เปล่าแบบระบบเดิม) · responsive: มือถือเรียงคอลัมน์แนวตั้ง จอกว้าง 3 คอลัมน์

- [ ] **Step 1: E2E ที่ล้มก่อน**: demo-player คลิก "Kanban" เห็น region "Todo", "Doing", "Done" และในหน้าไม่มี `button` (นอกจากเมนูออกจากระบบใน header: ตรวจเฉพาะใน `main`) · admin เพิ่มงาน "งาน E2E" แล้วเห็นในตาราง → แก้เป็น "งาน E2E แก้แล้ว" → ลบแล้วหายไป · ส่งชื่อว่าง (ช่องว่าง) → เห็น "กรุณากรอกชื่องาน" · mentor เปิด `/admin/works` → 404
- [ ] **Step 2:** ล้ม · **Step 3:** implement · **Step 4:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e` ผ่าน

---

### Task 3: เอกสาร

**Files:** Modify `AGENTS.md` (Plan line + Project Structure), `docs/handoff.md` (slice 7 เสร็จ ถัดไป slice 8 Deploy demo)

- [ ] แก้เฉพาะส่วนที่ระบุ
