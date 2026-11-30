# Design — Scrumification Rewrite (Next.js)

วันที่ 2026-11-28 · สถานะ: อนุมัติแล้ว (2026-11-28)
อ่านคู่กับ `AGENTS.md`, `docs/handoff.md` และ `docs/legacy-context.md`

## 1. เจตนาและเหตุผล

Scrumification คือเว็บแอปเกมสำหรับค่ายนักศึกษา OSSD ทีม ("มกุล" 0–9) สะสมแต้มจากการเช็กอินกิจกรรมและ achievement
นำแต้มไปซื้อไอเทม ขอใช้ไอเทมโดยให้ admin อนุมัติ และแข่งกันบน leaderboard

ระบบเดิมเขียนด้วย CodeIgniter 3 สมัยเรียน (ทำร่วมกับเพื่อน) เป้าหมายของการ rewrite คือทำให้เป็น **portfolio ที่เปิด public ได้**
โดยเปลี่ยนเป็น stack สมัยใหม่ก่อน แล้วจึงปรับ UX/UI ทีหลัง

**v1 = feature parity กับระบบเดิม** แต่แก้ bug ที่รู้แล้ว และแก้กติกาเกมบางข้อที่ระบบเดิมทำงานไม่สมเหตุสมผล (ระบุไว้ในหัวข้อ 6)

## 2. Goals / Non-goals / Anti-goals

**Goals**
- ทุก feature ในตาราง Controllers และหน้า admin ของ `docs/legacy-context.md` ใช้งานได้ ยกเว้นที่ระบุใน Non-goals
- แต้มและสต็อกถูกต้องเสมอ แม้มีคนกดพร้อมกัน
- ทุก action ตรวจสิทธิ์ที่ฝั่ง server
- มีเว็บ demo ที่ใช้ข้อมูลสมมติ และมีบัญชี demo แยกตาม role
- มี test ตาม testing policy ใน `AGENTS.md`

**Non-goals (v1)**
- สคริปต์ migrate ข้อมูลจาก MySQL เดิม (ตัดออก เพราะข้อมูลจริงขึ้น repo public ไม่ได้)
- การมอบหมายงาน (`work_assign`) และ Kanban ที่บันทึกข้อมูลจริง
- อัปโหลดรูปโปรไฟล์ (แสดงอักษรย่อแทน)
- หน้าปรับแต้มด้วยมือ
- REST API สำหรับ client อื่น
- หลายภาษา (UI เป็นภาษาไทยอย่างเดียว)
- ปรับ UX/UI ให้ดีกว่าระบบเดิม (ทำหลัง v1) แต่ v1 ใช้ shadcn/ui ตามปกติ ไม่ต้องลอก AdminLTE

**Anti-goals** (ถ้าเกิดขึ้น ถือว่าล้มเหลวแม้ระบบจะใช้งานได้)
- แต้มหรือสต็อกติดลบ หรือไม่ตรงกับ ledger
- ผู้เล่นทำ action ของ admin ได้ หรือทำแทนทีมอื่นได้
- มีข้อมูลส่วนตัวจริงหลุดเข้า repo
- ข้อมูลใน Supabase ถูกอ่านหรือเขียนผ่าน Data API ได้

## 3. Constraints

- Stack ตาม `AGENTS.md`: TypeScript, Next.js App Router, Tailwind + shadcn/ui, Auth.js (Credentials), PostgreSQL + Drizzle, pnpm
- Deployment: Vercel + Supabase (ใช้เป็น PostgreSQL อย่างเดียว) ตามข้อกำหนดใน `docs/handoff.md` หัวข้อ "ข้อกำหนดของ Supabase"
- Repo เป็น public ห้าม commit ข้อมูลจริงทุกชนิด
- การเพิ่ม dependency ใหม่ต้องได้รับอนุมัติตาม Dependency Rules ใน `AGENTS.md`
  - **อนุมัติแล้ว (2026-11-28):** `zod`, `postgres` (postgres-js), `bcryptjs`, `vitest`, `@playwright/test`, `tsx` (devDependency สำหรับรันสคริปต์) และ Docker compose สำหรับ Postgres บนเครื่อง
  - ตัวที่อยู่ใน stack แล้วนับว่าอนุมัติ: `next`, `drizzle-orm`, `drizzle-kit`, `next-auth` v5, Tailwind และ shadcn/ui
  - library สำหรับ parse CSV ขออนุมัติตอน slice 6 ส่วนตัวอื่นนอกจากนี้ต้องขออนุมัติก่อนทุกครั้ง
- Timezone ของเกมคือ `Asia/Bangkok` ตลอด

## 4. Approaches

| ทางเลือก | ข้อดี | ข้อเสีย |
|---|---|---|
| **A. Server Actions + ชั้น domain แยก** (เลือก) | เป็นแนวที่ Next.js แนะนำ โค้ดน้อย ใช้ type ร่วมกันทั้งระบบ และ logic เกมแยกออกมา test กับ Postgres ได้ตรงๆ | ไม่มี REST API ถ้าต้องการทีหลังต้องเพิ่ม Route Handler ที่เรียก service เดิม |
| B. REST (Route Handlers) + TanStack Query | ใกล้รูปแบบ AJAX ของระบบเดิม และได้ API สำหรับ client อื่น | โค้ดเยอะกว่ามาก ต้องดูแล type สองฝั่ง และเพิ่ม dependency |
| C. tRPC | type-safe ตลอดสาย | เพิ่ม dependency และชั้นโค้ด ซึ่งซ้ำกับสิ่งที่ Server Actions ให้อยู่แล้ว |

เจ้าของโปรเจกต์เลือก A

## 5. Architecture

### โครงสร้างโค้ด

```
src/
  app/                    route และหน้า (Server Components อ่านข้อมูลผ่าน queries.ts)
    (auth)/login/
    (game)/...            หน้าผู้เล่น
    admin/...             หน้า admin
    api/auth/[...nextauth]/route.ts
  features/<feature>/
    actions.ts            Server Actions: ตรวจ session และสิทธิ์ → validate ด้วย zod → เรียก service
    service.ts            logic เกม + transaction ห้าม import จาก next/* เพื่อให้ test ได้นอก Next.js
    queries.ts            ฟังก์ชันอ่านข้อมูลสำหรับหน้า
    *.test.ts             unit / integration test
  db/
    schema.ts             Drizzle schema
    client.ts             postgres-js client (prepare: false)
    seed.ts               ข้อมูลสมมติ
  lib/
    auth.ts               config ของ Auth.js + getCurrentUser()
    permissions.ts        ฟังก์ชันตรวจสิทธิ์ (หัวข้อ 7)
    time.ts               helper เวลา Asia/Bangkok
e2e/                      Playwright
drizzle/                  migration ที่ generate จาก drizzle-kit
public/images/teams|items/  รูปทีมและไอเทม (copy จาก legacy/assets/dist/img/)
```

feature ที่คาดไว้: `auth`, `teams`, `activities` (รวมเช็กอิน), `points` (ledger + achievement + รางวัลพิเศษ), `shop` (ซื้อ, คลัง, คำขอใช้), `leaderboard`, `individual-awards`, `users` (รวม import CSV), `reports`, `works`, `settings`

### Database connection

- Runtime ใช้ `DATABASE_URL` → Supavisor transaction mode (port `6543`) ผ่าน driver `postgres` (postgres-js) และตั้ง `prepare: false`
- `drizzle-kit` ใช้ `DIRECT_URL` → direct หรือ session mode (port `5432`)
- Local และ CI ใช้ PostgreSQL ใน Docker (`docker compose`) โดยทั้งสองตัวแปรชี้ไปที่ DB เดียวกัน
- ปิด Data API ใน Supabase dashboard (อยู่ใน checklist ของ deploy)

### Auth

- Auth.js Credentials ล็อกอินด้วย username + password และเก็บ bcrypt hash
- Session strategy เป็น JWT (Credentials บังคับ) เก็บแค่ `userId`
- `getCurrentUser()` โหลด user จาก DB ทุก request ที่ต้องตรวจสิทธิ์ เพื่อให้การเปลี่ยน role หรือทีม และการปิดบัญชี มีผลทันที
- `middleware.ts` กันทุก route ยกเว้น `/login` แต่ไม่นับเป็นการตรวจสิทธิ์จริง ทุก Server Action และหน้า admin ต้องตรวจซ้ำที่ฝั่ง server

### Concurrency

ทุก mutation ที่กระทบแต้มหรือคลังของทีมทำใน transaction เดียว และทำตามลำดับนี้
1. `SELECT ... FROM teams WHERE id = $1 FOR UPDATE` lock แถวทีม
2. ถ้าเกี่ยวกับไอเทม Daily หรือ Special ให้ `SELECT ... FROM shop_items WHERE id = $1 FOR UPDATE`
3. ตรวจกติกา → เขียนข้อมูล → อัปเดต `teams.point_balance`

ลำดับการ lock ตายตัวเสมอ (ทีม → ไอเทม) เพื่อกัน deadlock

## 6. Domain และกติกาเกม

### 6.1 ผู้ใช้ ทีม และ role

- role (enum) มี 5 แบบ: `player`, `mentor`, `product_owner`, `scrum_master`, `administrator`
  - "admin" ในเอกสารนี้หมายถึง `scrum_master` หรือ `administrator`
- ผู้ใช้ 1 คนมี role เดียว และอยู่ได้ไม่เกิน 1 ทีม (`users.team_id`)
  - `mentor` ต้องมีทีม คือทีมที่ตัวเองดูแล แทน `relation_role` และ hack `id - 13`
  - `player` อาจยังไม่มีทีม เช่น หลัง import ผู้เล่นที่ไม่มีทีมจะถูกเช็กอินไม่ได้
  - role อื่นต้องไม่มีทีม (บังคับด้วย `CHECK`)
- `users.position` = ตำแหน่งในทีม (เดิมคือ `users.code` เช่น "ประธานมกุล") เป็นข้อความ แสดงผลอย่างเดียว
- **จำนวนสมาชิกทีม** = จำนวน user ที่ `role = player`, `is_active = true` และ `team_id` เป็นทีมนั้น โดยไม่นับพี่เลี้ยง

### 6.2 กิจกรรมและการเช็กอิน

- กิจกรรมมี `start_date`–`end_date`, `start_time`–`end_time` (ตีความเป็นเวลา Asia/Bangkok) และ `is_active`
- **กิจกรรมของวันนี้** = `is_active` และวันนี้อยู่ในช่วง `start_date`–`end_date`
- **ผู้ที่เช็กอินให้ได้:** พี่เลี้ยง (เฉพาะ player ในทีมตัวเอง) และ admin (player ทีมไหนก็ได้) ผู้เล่นเช็กอินเองไม่ได้ (เหมือนระบบเดิม)
- **เงื่อนไข (พี่เลี้ยง):** เช็กอินหรือยกเลิกได้เฉพาะวันนี้ วันนี้ต้องอยู่ในช่วงวันที่ของกิจกรรม และเวลาปัจจุบันต้องอยู่ในช่วงเวลาของกิจกรรม
- **เงื่อนไข (admin):** เลือก `checkin_date` ได้ทุกวันที่อยู่ในช่วง `start_date`–`end_date` ของกิจกรรม ทั้งย้อนหลังและล่วงหน้า แล้วเช็กอินหรือยกเลิกของวันนั้นได้ โดยไม่ต้องอยู่ในช่วงเวลาของกิจกรรม
  - ใช้แก้เช็กอินที่ผิดหรือตกหล่น เพราะ v1 ไม่มีหน้าปรับแต้มด้วยมือ
  - ระบบเดิมให้ ScrumMaster ข้ามได้แค่ช่วงเวลา และเฉพาะวันนี้
  - หน้า `/check-in` ของ admin จึงมีตัวเลือกวันที่ ค่าเริ่มต้นคือวันนี้ และแสดงกิจกรรมที่ช่วงวันที่ครอบคลุมวันที่เลือก
- กิจกรรมที่ `is_active = false` ไม่มีใครเช็กอินได้ (ระบบเดิมไม่เช็กข้อนี้)
- player 1 คนเช็กอินได้ 1 ครั้งต่อกิจกรรมต่อวัน บังคับด้วย partial unique index `(activity_id, user_id, checkin_date) WHERE cancelled_at IS NULL`
- **toggle:** ถ้ามีเช็กอินวันนี้อยู่แล้ว การกดอีกครั้งคือยกเลิก
  - ตั้ง `cancelled_at` และ `cancelled_by` ไม่ลบแถว เพื่อให้ ledger อ้างอิงได้
  - หลังยกเลิกแล้วเช็กอินใหม่ได้ (สร้างแถวใหม่)
- `checkin_date` คือวันที่ที่เช็กอินนับให้ (ของพี่เลี้ยงคือวันนี้ตามเวลา Asia/Bangkok ส่วนของ admin คือวันที่ที่เลือก) และ `checked_in_at` คือเวลาที่กดจริงเสมอ

### 6.3 แต้ม (ledger)

ทุกการเปลี่ยนแปลงแต้มเขียนลง `point_transactions` (append-only ห้าม update หรือ delete) และอัปเดต `teams.point_balance` ใน transaction เดียวกัน
`teams.point_balance` มี `CHECK (point_balance >= 0)`

| kind | เกิดเมื่อ | amount |
|---|---|---|
| `checkin` | เช็กอิน 1 ครั้ง: เขียน 1 แถวต่อทุก achievement ที่ผูกกับกิจกรรมนั้น | `+ achievement.points / จำนวนสมาชิกทีม ณ ตอนนั้น` |
| `checkin_reversal` | ยกเลิกเช็กอิน: กลับทุกแถวของเช็กอินนั้น | ติดลบ เท่ากับแถวเดิมทุกตำแหน่งทศนิยม |
| `special_award` | admin มอบรางวัลพิเศษ | `+ achievement.points` |
| `special_award_reversal` | admin เพิกถอนรางวัลพิเศษ | ติดลบ เท่ากับตอนมอบ |
| `purchase` | ซื้อไอเทม | `- ราคา × จำนวน` |

- ถ้าการกลับรายการหรือการซื้อทำให้ `point_balance < 0` ให้ปฏิเสธพร้อมข้อความ เช่น "ทีมใช้แต้มไปแล้ว ยกเลิกไม่ได้" หรือ "แต้มไม่พอ"
  - ตรวจในโค้ดก่อน และ `CHECK` เป็นด่านสุดท้าย
- ถ้าจำนวนสมาชิกทีมเป็น 0 ห้ามหารด้วยศูนย์ (ในทางปฏิบัติไม่เกิด เพราะคนที่ถูกเช็กอินเป็นสมาชิกเอง)
- ภายหลังการแก้ `achievement.points` หรือเปลี่ยนสมาชิกทีม ไม่กระทบรายการเก่า มีผลกับรายการใหม่เท่านั้น
- **ความละเอียด:** `amount` และ `point_balance` เป็น `numeric(12,4)` เก็บผลหารแต่ละแถวปัดเป็น 4 ตำแหน่ง ส่วน UI แสดงเป็นจำนวนเต็ม (ปัดครึ่งขึ้น)
- **ยอดคงเหลือ** = `teams.point_balance` (ใช้ซื้อของ)
- **แต้มสะสม** = ผลรวม `amount` ทุก kind ยกเว้น `purchase` (ใช้จัดอันดับ)

### 6.4 Achievement

- `achievements.kind` (enum) มี 2 แบบ
  - `activity`: ต้องมี `activity_id` และได้แต้มอัตโนมัติจากการเช็กอิน (หนึ่งกิจกรรมผูกได้หลาย achievement)
  - `special`: ต้องไม่มี `activity_id` และ admin มอบเอง
  - เดิมใช้ `target_activity = 0` แยกประเภท
- รางวัลพิเศษ (`special_awards`) มอบให้ทีมเดิมซ้ำได้หลายครั้ง (ระบบเดิมนับ `count * point`)
  - เพิกถอนได้ โดยตั้ง `revoked_at` และเขียน reversal
- หน้า Home แสดงความคืบหน้า achievement ของทีม: ชื่อ, รายละเอียด, จำนวนเช็กอินที่นับ และแต้มที่ได้จาก achievement นั้น (รวมจาก ledger)

### 6.5 ร้านค้า

ประเภทไอเทม (enum `shop_item_type`)

| type | กติกา |
|---|---|
| `common` | ซื้อได้ไม่จำกัด ทุกเวลา |
| `daily` | ขายได้ไม่เกิน `daily_limit` ชิ้นต่อวัน **รวมทุกทีม** เฉพาะช่วง `sale_start_time`–`sale_end_time` ของทุกวัน และถ้ากำหนด `sale_start_date` / `sale_end_date` ต้องอยู่ในช่วงนั้นด้วย ยอดคงเหลือวันนี้ = `daily_limit − SUM(quantity)` ของ purchase ที่ `sale_date` = วันนี้ จึงไม่ต้องมี job รีเซ็ต |
| `special` | มีสต็อกรวม `stock` ซื้อแล้วลดสต็อก มี `CHECK (stock >= 0)` |

- ไอเทมที่ `is_active = false` ซื้อไม่ได้ แต่ของที่อยู่ในคลังยังขอใช้ได้
- **ผู้ที่ซื้อได้:** player และ mentor (ซื้อให้ทีมตัวเอง) และ admin (ซื้อให้ทีมไหนก็ได้)
- `quantity ≥ 1` และบันทึก `unit_price` ณ ตอนซื้อ
- **ขั้นตอนการซื้อ** (ใน transaction เดียว): lock ทีม → lock ไอเทม (ถ้าเป็น daily หรือ special) → ตรวจช่วงเวลา, สต็อก และแต้ม → insert `purchases` → insert ledger `purchase` → อัปเดตยอดคงเหลือ และอัปเดต `stock` (ถ้าเป็น special)

### 6.6 คลังและคำขอใช้ไอเทม

- **คลังของทีมต่อไอเทม** = `SUM(purchases.quantity)` − จำนวนคำขอที่ status เป็น `requested` หรือ `approved`
- **ผู้ที่ขอใช้ได้:** player และ mentor ของทีมนั้น และ admin
  - 1 คำขอ = 1 ชิ้น ขอได้เมื่อคลัง > 0 (lock ทีมก่อนตรวจ)
  - ทีมเดียวกันมีคำขอค้างพร้อมกันหลายรายการได้
- **ผู้ที่อนุมัติหรือปฏิเสธ:** admin เท่านั้น ทำได้เฉพาะคำขอที่เป็น `requested` (ตรวจด้วย `UPDATE ... WHERE status = 'requested'` กันการกดซ้ำ)
  - ตอนปฏิเสธใส่เหตุผลได้ (ไม่บังคับ)
  - คำขอที่ถูกปฏิเสธไม่นับในสูตรคลัง ไอเทมจึงคืนเข้าคลังเอง
  - การปฏิเสธเป็นของใหม่ ระบบเดิมไม่มี
- **แจ้งเตือน:** หน้า Home ของสมาชิกและพี่เลี้ยงในทีมแสดงคำขอที่ถูกอนุมัติหรือปฏิเสธแล้วและ `seen_at IS NULL`
  - ตั้ง `seen_at` เมื่อแสดงครั้งแรก (ใครในทีมเห็นก่อนก็นับ)
- หน้า admin "คำขอใช้ไอเทม" แสดงคำขอที่ค้างอยู่ก่อน และดูประวัติได้

### 6.7 Leaderboard และรางวัลรายบุคคล

- อันดับทีมเรียงจาก**แต้มสะสม** (ไม่ใช่ยอดคงเหลือ) ใช้ `RANK()` ทีมที่แต้มเท่ากันได้อันดับเดียวกัน
  - ไม่นับทีมที่ไม่มีสมาชิก
  - แสดงชื่อทีม, สี, รูป และแต้มสะสม
- รางวัลรายบุคคล: admin สร้างรางวัล (`individual_awards`: ชื่อ, รายละเอียด) แล้วมอบให้ user (`user_individual_awards`)
  - หน้า leaderboard แสดงรายการ ชื่อรางวัล → ผู้ได้รับ → ทีม
- admin เปิดหรือปิดการแสดง leaderboard ได้ (`app_settings.leaderboard_visible`)
  - ถ้าปิด ผู้ใช้ที่ไม่ใช่ admin จะเห็นข้อความว่ายังไม่เปิดให้ดู
  - admin เห็นเสมอ และมีปุ่มสลับอยู่บนหน้านั้น

### 6.8 Work และ Kanban

- `works` (ชื่องาน) มีหน้า CRUD ใน admin
- หน้า Kanban เป็น UI ตัวอย่างเหมือนระบบเดิม ไม่อ่านหรือเขียน DB

## 7. สิทธิ์

| การกระทำ | player | mentor | product_owner | admin |
|---|---|---|---|---|
| ดูสมาชิกทีม (ทุกทีม) | ✓ | ✓ | ✓ | ✓ |
| ดูกิจกรรมและสถานะเช็กอิน (ทุกทีม) | ✓ | ✓ | ✓ | ✓ |
| เช็กอิน / ยกเลิก | – | ทีมตัวเอง เฉพาะวันนี้ | – | ทุกทีม เลือกวันที่ได้ |
| ดูยอดคงเหลือ, คลัง, achievement | ทีมตัวเอง | ทีมตัวเอง | ทุกทีม (อ่านอย่างเดียว) | ทุกทีม |
| ซื้อไอเทม / ขอใช้ไอเทม | ทีมตัวเอง | ทีมตัวเอง | – | ทุกทีม |
| อนุมัติ / ปฏิเสธคำขอ | – | – | – | ✓ |
| Leaderboard | เมื่อเปิด | เมื่อเปิด | เมื่อเปิด | เสมอ + สลับได้ |
| Report | – | – | อ่านอย่างเดียว | ✓ |
| หน้า admin อื่นทั้งหมด | – | – | – | ✓ |
| Kanban | ✓ | ✓ | ✓ | ✓ |

ผู้ใช้ที่ `is_active = false` ล็อกอินไม่ได้ และ action ทุกตัวปฏิเสธ
ทุกแถวในตารางนี้ต้องมี test ฝั่ง server อย่างน้อย 1 กรณีที่ "ถูกปฏิเสธ"

## 8. Schema (PostgreSQL)

ระบุเฉพาะคอลัมน์และ constraint ที่สำคัญ ทุกตารางมี `id` (identity) และ `created_at timestamptz default now()` ตามความเหมาะสม และ FK ทุกตัวเป็น `ON DELETE RESTRICT`

- `teams`: `name` unique, `display_order` int unique, `color` text, `image_path` text, `point_balance numeric(12,4) not null default 0 CHECK (>= 0)`
- `users`: `name`, `username` unique, `password_hash`, `role` enum, `team_id` FK null, `position` text null, `is_active` bool, `is_protected` bool default false (บัญชี demo ดูหัวข้อ 11), `updated_at`
  - `CHECK`: `mentor` → `team_id not null` และ role อื่นที่ไม่ใช่ `player`/`mentor` → `team_id is null`
- `activities`: `name`, `start_date`, `end_date`, `start_time`, `end_time`, `is_active`, `updated_at`
  - `CHECK (start_date <= end_date AND start_time < end_time)`
- `check_ins`: `activity_id`, `user_id`, `checkin_date date`, `checked_in_at timestamptz`, `checked_in_by`, `cancelled_at` null, `cancelled_by` null
  - partial unique index ตามหัวข้อ 6.2
- `achievements`: `name`, `detail` null, `points int CHECK (> 0)`, `kind` enum, `activity_id` null
  - `CHECK ((kind = 'activity') = (activity_id IS NOT NULL))`
- `special_awards`: `team_id`, `achievement_id` (ต้องเป็น kind `special` ตรวจใน service), `awarded_by`, `awarded_at`, `revoked_at` null, `revoked_by` null
- `point_transactions`: `team_id`, `kind` enum, `amount numeric(12,4) CHECK (<> 0)`, `achievement_id` null, `check_in_id` null, `special_award_id` null, `purchase_id` null, `created_by`, `created_at`
  - `CHECK` ให้ FK ที่อ้างอิงตรงกับ kind
  - index `(team_id, kind)`
- `shop_items`: `name`, `description` null, `type` enum, `price int CHECK (> 0)`, `image_path`, `stock int null CHECK (>= 0)`, `daily_limit int null CHECK (> 0)`, `sale_start_time time null`, `sale_end_time time null`, `sale_start_date date null`, `sale_end_date date null`, `is_active`
  - `CHECK`: `special` → `stock not null`, `daily` → `daily_limit`, `sale_start_time` และ `sale_end_time` ต้องไม่เป็น null
- `purchases`: `team_id`, `shop_item_id`, `quantity int CHECK (> 0)`, `unit_price int`, `bought_by`, `bought_at timestamptz`, `sale_date date`
  - index `(shop_item_id, sale_date)`
- `item_use_requests`: `team_id`, `shop_item_id`, `status` enum (`requested`, `approved`, `rejected`), `requested_by`, `requested_at`, `decided_by` null, `decided_at` null, `reject_reason` null, `seen_at` null
  - index `(status, requested_at)`
- `individual_awards`: `name`, `detail` null
- `user_individual_awards`: `user_id`, `individual_award_id`, `awarded_at`
- `works`: `name`
- `app_settings`: `key text primary key`, `value jsonb`

หน้า admin ใช้การปิดใช้งาน (`is_active`) แทนการลบ สำหรับ entity ที่มีประวัติอ้างอิง (user, activity, shop item)
การลบจริงทำได้เฉพาะ entity ที่ยังไม่มีการอ้างอิง (FK `RESTRICT` กันไว้ และ UI แสดงข้อความที่เข้าใจได้)

## 9. หน้าจอ

| Route | เนื้อหา | แทนของเดิม |
|---|---|---|
| `/login` | ฟอร์มล็อกอิน | `Login` |
| `/` | สรุปทีม: ยอดคงเหลือ, แต้มสะสม, อันดับ (ถ้า leaderboard เปิด), แจ้งเตือนคำขอ, achievement ของทีม และกิจกรรมวันนี้ admin กับ PO เลือกทีมได้ | `Home` |
| `/teams/[id]` | สมาชิกทีม (ชื่อ, ตำแหน่ง, อักษรย่อ) | `Challenger` |
| `/check-in` | กิจกรรมวันนี้ → รายชื่อ player ของทีม → กดเช็กอินหรือยกเลิก admin เลือกทีมได้ และคนที่ไม่มีสิทธิ์เห็นแบบอ่านอย่างเดียว | `Mainreward` |
| `/shop` | รายการไอเทม (ราคา, ประเภท, สต็อกหรือยอดวันนี้, ช่วงเวลาขาย), ซื้อ, คลังของทีม และขอใช้ admin เลือกทีมได้ | `Achievement` (เมนู Shopping) |
| `/leaderboard` | อันดับทีม + รางวัลรายบุคคล + ปุ่มสลับสำหรับ admin | `Leaderboard` |
| `/kanban` | UI ตัวอย่าง | `Kanban` |
| `/admin/users` | CRUD (ชื่อ, username, รหัสผ่าน, role, ทีม, ตำแหน่ง, เปิด/ปิด) + import CSV | Users, Assign Role |
| `/admin/teams` | แก้ชื่อ, สี, รูป (เลือกจากรูปที่มี) | Groups |
| `/admin/activities` | CRUD + เปิด/ปิด | Activity |
| `/admin/achievements` | CRUD | Achievement |
| `/admin/special-awards` | มอบหรือเพิกถอนรางวัลพิเศษให้ทีม | User Achievement |
| `/admin/individual-awards` | CRUD รางวัลรายบุคคล + มอบให้ user | Individual, User Individual |
| `/admin/shop` | CRUD ไอเทม | Shop |
| `/admin/item-requests` | อนุมัติหรือปฏิเสธ + ประวัติ | Request Item |
| `/admin/works` | CRUD | Work |
| `/admin/reports/activities` | เช็กอินตามช่วงวันที่และทีม (วันที่, กิจกรรม, ผู้เล่น, ผู้เช็กอินให้, สถานะยกเลิก) | Activity Report |
| `/admin/reports/achievements` | ต่อทีม ต่อ achievement: จำนวนเช็กอินที่นับ และแต้มที่ได้ | Achievement Report |

หมายเหตุ (slice 6): หน้า report ย้ายไปอยู่ที่ `/reports/activities` และ `/reports/achievements` เพราะ Product Owner ต้องดู report ได้ (หัวข้อ 7) แต่ทุกหน้าใต้ `/admin` ต้องเป็น admin

ระบบเดิมมีหน้า "Roles Management" ซึ่งไม่ทำต่อ เพราะ role เป็น enum ตายตัวแล้ว

### Import CSV

- คอลัมน์: `name, username, password, code, team`
  - `code` → `position`
  - `team` ไม่บังคับ ใส่ได้ทั้งชื่อทีมและเลข 0–9
  - ผู้ใช้ที่ import เข้ามาเป็น `player` ทั้งหมด
- มี header row ได้ เข้ารหัส UTF-8 (รองรับ BOM ที่ Excel ใส่)
- validate ทุกแถวก่อนบันทึก (username ซ้ำทั้งในไฟล์และใน DB, ช่องว่าง, ทีมที่ไม่มีอยู่)
  - ถ้ามีข้อผิดพลาด จะไม่บันทึกเลย และแสดงรายการข้อผิดพลาดพร้อมเลขแถว
  - ถ้าผ่าน จะ insert ทั้งหมดใน transaction เดียว และ hash รหัสผ่านตอนนั้น

## 10. Testing

ตาม Project Testing Policy ใน `AGENTS.md`

- **Unit (Vitest):** ฟังก์ชันล้วน เช่น การคำนวณแต้มต่อเช็กอิน, การตรวจช่วงวันที่และเวลาตาม Asia/Bangkok, การคำนวณยอด Daily, การ parse และ validate CSV, ฟังก์ชันใน `permissions.ts`
- **Integration (Vitest + PostgreSQL จริง):** ทุก `service.ts` ที่เขียน DB ใช้ DB แยกสำหรับ test และล้างข้อมูลระหว่าง test ต้องมีอย่างน้อยกรณีต่อไปนี้
  - เช็กอินแล้วยกเลิก: ledger สุทธิเป็น 0
  - ยกเลิกเช็กอินหลังใช้แต้มไปแล้ว: ถูกปฏิเสธ
  - ซื้อพร้อมกันสองทีมแย่ง Special หรือ Daily ชิ้นสุดท้าย: ได้ทีมเดียว (ยิง 2 transaction พร้อมกันจริง)
  - ขอใช้ไอเทมเกินจำนวนในคลัง และอนุมัติคำขอเดียวกันซ้ำ: ถูกปฏิเสธ
  - ปฏิเสธคำขอ: คลังคืน
  - แต้มสะสมไม่ลดเมื่อซื้อของ
  - ทุกแถวในตารางสิทธิ์ (หัวข้อ 7)
- **E2E (Playwright):** flow หลักต่อ slice ด้วยบัญชี demo เช่น ล็อกอินแต่ละ role, พี่เลี้ยงเช็กอิน, ผู้เล่นซื้อของแล้วขอใช้, admin อนุมัติ แล้วผู้เล่นเห็นแจ้งเตือน
- **CI (GitHub Actions):** lint, typecheck, unit + integration (มี postgres service container) และ E2E กับ `pnpm build` + `pnpm start`

## 11. Seed และ demo

- 10 ทีม "มกุล 0"–"มกุล 9" ใช้รูป `cluster0–9.png` และสีที่ต่างกัน
- ทีมละ 4–6 player และพี่เลี้ยง 1 คน ใช้ชื่อสมมติภาษาไทย
- บัญชี demo: `demo-player`, `demo-mentor` (ทีมเดียวกับ `demo-player`), `demo-po`, `demo-scrummaster` รหัสผ่านเดียวกัน และเขียนไว้ใน README (เป็นข้อมูลสมมติ จึงเปิดเผยได้)
- **บัญชี demo ถูกป้องกัน** (`is_protected = true`): service ปฏิเสธการแก้ไข เปลี่ยนรหัสผ่าน เปลี่ยน role หรือทีม ปิดใช้งาน และลบ ไม่ว่าใครทำ ส่วนหน้า `/admin/users` แสดงบัญชีเหล่านี้แบบอ่านอย่างเดียว ต้องมี integration test
- กิจกรรมตั้งวันที่แบบสัมพัทธ์กับวันที่รัน seed **ครอบคลุมอย่างน้อย 9 วัน** (เช่น เมื่อวาน ถึง +8 วัน) และมีช่วงเวลากว้าง เพื่อให้ demo เช็กอินได้ประมาณ 8 วันหลัง reset แต่ละครั้ง

### Demo reset

- สคริปต์ `pnpm demo:reset` ล้างข้อมูลทุกตาราง แล้ว seed ใหม่
  - รันได้เฉพาะเมื่อตั้ง `DEMO_RESET=true` ถ้าไม่ตั้ง ให้หยุดทันทีพร้อมข้อความ error
- GitHub Action "Demo reset" รัน `demo:reset` **เมื่อกดรันเองเท่านั้น** (`workflow_dispatch` ไม่มี cron) หรือรันจากเครื่องเจ้าของโปรเจกต์ก็ได้
  - ใช้ secret `DEMO_DIRECT_URL` (connection แบบ direct ของ DB demo)
  - DB demo บน Supabase ไม่นับเป็น production ตาม testing policy แต่การ seed หรือ reset ทำได้ผ่านสคริปต์นี้เท่านั้น
- ขั้นตอนก่อนให้คนดู demo: restore โปรเจกต์ใน Supabase (ถ้าถูก pause) → รัน "Demo reset" → ส่งลิงก์
- มี achievement ทั้งสองแบบ, ไอเทมครบทั้งสามประเภท, ประวัติเช็กอินและการซื้อบางส่วน และคำขอที่ค้างอยู่ 1–2 รายการ
- ประวัติใน seed ต้องสร้างผ่าน service เพื่อให้ ledger และยอดคงเหลือตรงกัน
- รูปไอเทม: copy จาก `legacy/assets/dist/img/item/` และเปลี่ยนชื่อ `Daliy.png` → `daily.png`

## 12. ลำดับการสร้าง

ตาม vertical slice ใน `docs/handoff.md` แต่ละ slice เสร็จพร้อม schema, service, UI และ test

1. Scaffold + Auth / RBAC: ล็อกอิน, role, `permissions.ts`, layout, หน้า `/admin/users` แบบพื้นฐาน, seed ผู้ใช้และทีม
2. กิจกรรม + เช็กอิน: ยังไม่เขียนแต้ม
3. แต้ม + achievement: ledger, `point_balance`, เพิ่มการเขียน ledger ใน service เช็กอิน, รางวัลพิเศษ และ achievement บนหน้า Home
4. ร้านค้า + คำขอใช้ไอเทม + แจ้งเตือน
5. Leaderboard + รางวัลรายบุคคล
6. หน้า admin ที่เหลือ + report + import CSV
7. Kanban + works
8. Deploy demo: Vercel + Supabase ตาม checklist หัวข้อ 13 และ workflow "Demo reset" แบบกดรันเอง

การป้องกันบัญชี demo (`is_protected`) ทำตั้งแต่ slice 1 พร้อมหน้า `/admin/users`

## 13. Deploy checklist

- Supabase: สร้างโปรเจกต์ → **ปิด Data API** → ได้ connection string ทั้งสองแบบ
- Vercel env: `DATABASE_URL` (pooler `6543`), `DIRECT_URL` (`5432`), `AUTH_SECRET`
- Migration รันจากเครื่องหรือจาก CI ด้วย `DIRECT_URL` และ seed ครั้งแรกด้วย `DEMO_RESET=true pnpm demo:reset`
- GitHub Secrets: `DEMO_DIRECT_URL` สำหรับ workflow "Demo reset" ที่กดรันเอง (หัวข้อ 11)
- ยอมรับว่า Supabase free tier จะ pause หลังไม่มีการใช้งาน 7 วัน

## 14. สิ่งที่ปล่อยให้ผู้สร้างตัดสินใจ

- โครงสร้างย่อยภายใน `src/app` และ `src/features` การตั้งชื่อไฟล์ และ component ของ shadcn/ui ที่จะใช้
- วิธีจัดการ timezone: ใช้ `Intl` ของ Node ก่อน ถ้าต้องการ library ให้ขออนุมัติตาม Dependency Rules
- library สำหรับ parse CSV (ขออนุมัติ dependency ตอน slice 6)
- รูปแบบ UI, ข้อความแจ้งเตือน (toast) และ loading state
- รายละเอียดการตั้งค่า Docker compose, Vitest และ Playwright
- การจำกัดจำนวนครั้งล็อกอิน (rate limit) ไม่บังคับใน v1

## 15. สิ่งที่เปลี่ยนจากระบบเดิมโดยตั้งใจ

| เรื่อง | ระบบเดิม | v1 |
|---|---|---|
| คำนวณแต้ม | คำนวณใหม่ทั้งหมดจากจำนวนสมาชิกปัจจุบัน | ledger ต่อเช็กอิน ใช้จำนวนสมาชิก ณ ตอนนั้น |
| Leaderboard | เรียงจากยอดคงเหลือ | เรียงจากแต้มสะสม |
| Daily item | เช็กจำนวนแต่ไม่ตัดสต็อก ใช้ช่วงเวลาครั้งเดียว | จำกัดต่อวันรวมทุกทีม และช่วงเวลาวนทุกวัน |
| คำขอใช้ไอเทม | แถวเดียวต่อทีมต่อไอเทม อนุมัติได้อย่างเดียว | 1 คำขอ = 1 แถว อนุมัติหรือปฏิเสธได้ |
| ช่วงเช็กอิน | เช็กแค่เวลา ScrumMaster ข้ามได้แค่เวลา | เช็กวันที่ + เวลา + `is_active` และ admin เลือกวันที่ในช่วงกิจกรรมได้ (แก้ย้อนหลังได้) |
| ผู้ใช้กับ role | หลาย role, อ่าน `roles[0]`, map ด้วย `id - 13` | role เดียว + `team_id` |
| ลบข้อมูล | ลบจริงผ่าน generic CRUD | ปิดใช้งาน หรือลบได้เมื่อไม่มีการอ้างอิง |
| รูปโปรไฟล์ | อัปโหลด | อักษรย่อ |
