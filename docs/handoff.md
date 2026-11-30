# Handoff — Scrumification Rewrite

บันทึกการตัดสินใจก่อนเริ่ม rewrite จาก CodeIgniter 3 เป็น Next.js (วันที่ 2026-11-28)
อ่านคู่กับ `AGENTS.md` (stack และ rule) และ `docs/legacy-context.md` (ระบบเดิม)

## เป้าหมาย

- ทำโปรเจกต์สมัยเรียน (ทำร่วมกับเพื่อน) ให้เป็น **ผลงานโชว์ (portfolio)** ที่เปิด public ได้
- ลำดับความสำคัญ: **Tech stack ใหม่ก่อน** แล้วจึงปรับ UX/UI
- **v1 = feature parity** กับระบบเดิม (ดูรายการ feature ใน `docs/legacy-context.md`)

## สิ่งที่ตัดสินใจแล้ว

| เรื่อง | การตัดสินใจ |
|---|---|
| Repo | repo ใหม่ที่ public และ history สะอาด ส่วน repo เดิมเปลี่ยนเป็น private ไว้เป็น archive (เก็บ commit ของเพื่อนไว้ครบ) |
| โค้ดเดิม | copy ไว้ใน `legacy/` เพื่อใช้เป็นต้นแบบ ห้ามแก้ ไม่ต้องทำให้รันได้ |
| Next.js app | อยู่ที่ root ของ repo |
| Stack | TypeScript, Next.js (App Router), Tailwind + shadcn/ui, Auth.js (Credentials), PostgreSQL + Drizzle, pnpm |
| License | MIT, copyright ร่วม: Namchok Singhachai, Jiranuwat Jaiyen, Thutsaneeya Chanrong |
| Deployment | Vercel (app) + Supabase (ใช้เป็น PostgreSQL อย่างเดียว) ส่วนหน้า portfolio แยกทำทีหลัง |
| Testing | Vitest (unit / game logic) + integration test กับ PostgreSQL จริง (Docker บนเครื่อง, service container ใน CI) + Playwright (E2E) + GitHub Actions |
| Testing policy | agent เขียนและรัน test ได้เอง ห้ามลบหรือลดความเข้มของ test ห้ามรัน test กับ production DB และแต่ละ slice ต้องมี test ผ่านก่อนไป slice ถัดไป |
| Data model แต้ม | ledger `point_transactions` คู่กับคอลัมน์ยอดคงเหลือ (เช่น `teams.point_balance`) ที่มี `CHECK (point_balance >= 0)` อัปเดตยอดใน transaction เดียวกับการ insert ledger และ lock แถวทีมด้วย `SELECT ... FOR UPDATE` |

### ข้อกำหนดของ Supabase

- **Runtime (Vercel)**: ต่อผ่าน Supavisor pooler แบบ transaction mode (port `6543`) ถ้าใช้ `postgres-js` ต้องตั้ง `prepare: false` ส่วน transaction และ `SELECT ... FOR UPDATE` ภายใน request เดียวใช้ได้ตามปกติ
- **Migration**: `drizzle-kit` ต่อแบบ direct หรือ session mode (port `5432`) ไม่ใช้ pooler ที่ port `6543`
- **Auth**: ใช้ Auth.js ตามเดิม ไม่ใช้ Supabase Auth
- **ความปลอดภัย**: Supabase เปิด Data API (PostgREST) ให้ schema `public` อัตโนมัติ ตารางที่ไม่มี RLS จะถูกอ่านเขียนได้ด้วย anon key ที่เป็น key สาธารณะ ต้องปิด Data API ใน dashboard (แนะนำ) หรือเปิด RLS ทุกตารางโดยไม่สร้าง policy
- **ข้อจำกัดที่ยอมรับแล้ว**: โปรเจกต์ free tier ถูก pause เมื่อไม่มีการใช้งาน 7 วัน ต้อง restore เองใน dashboard ก่อนเปิดให้คนดู
- **โค้ดย้ายได้**: เข้าถึง DB ผ่าน Drizzle + PostgreSQL มาตรฐานจุดเดียว เพื่อให้ย้ายผู้ให้บริการได้ด้วยการเปลี่ยน connection string และ driver

### เหตุผลที่เลือก PostgreSQL

ระบบต้องให้แต้มและสต็อกถูกต้องเสมอ จึงใช้ transaction + `SELECT ... FOR UPDATE`, `CHECK` constraint
(แต้มห้ามติดลบ, สต็อกห้ามติดลบ), unique index กันเช็กอินซ้ำต่อวัน, enum สำหรับสถานะไอเทมและประเภทร้าน,
window function สำหรับ leaderboard, view สำหรับ report, `timestamptz` สำหรับช่วงเวลากิจกรรม และ UTF-8 ทั้งระบบ

## ข้อห้ามเรื่องข้อมูลส่วนตัว (repo เป็น public)

- **ห้าม commit ข้อมูลจริง** เช่น ชื่อจริง, รหัสนักศึกษา, รหัสผ่านหรือ hash, รูปถ่ายบุคคล หรือประวัติเช็กอินจริง
- ใช้ **ข้อมูลสมมติ** (seed) เท่านั้น
- SQL dump จริง, รูปผู้ใช้ และผลรัน Robot อยู่เฉพาะใน repo เดิม (private) และไม่ copy มา

## ข้อกำหนดเพิ่มเติมของ v1

- **แก้ bug ที่รู้แล้ว ไม่ลอกตามระบบเดิม** (ดู "ข้อควรระวัง / Tech debt" ใน `docs/legacy-context.md`):
  - เช็กสิทธิ์ทุก endpoint ที่ฝั่ง server เช่น การอนุมัติไอเทมต้องเป็น admin เท่านั้น
  - ห้ามต่อ SQL จาก input ให้ใช้ Drizzle / parameterized query และ validate input
  - ไม่ทำ CRUD แบบ generic ที่รับชื่อตารางจาก URL
  - ใช้ role / relation ที่ชัดเจน แทน hack `id - 13` / `id - 11`
- **ตั้งชื่อใหม่ให้ถูกต้อง**: `calulate_point` → `calculatePoints`, `ProductOwener` → `ProductOwner`, สถานะ `"Comple"` → enum ที่มีความหมาย
- **Kanban**: ระบบเดิมเป็น UI เปล่า v1 ทำ UI เท่าเดิม ส่วน `work_assign` ยังไม่มีโค้ดใช้งาน
- **Demo**: seed ข้อมูลสมมติ (ทีม, กิจกรรม, achievement, ไอเทม) และบัญชี demo แยกตาม role (ผู้เล่น, พี่เลี้ยง, ScrumMaster)
- **ลำดับการสร้าง (vertical slice)**: แต่ละ feature เสร็จพร้อม schema, logic, UI และ test ก่อนไป feature ถัดไป
  1. Auth / RBAC
  2. กิจกรรม + เช็กอิน
  3. แต้ม + achievement
  4. ร้านค้า + การอนุมัติใช้ไอเทม
  5. Leaderboard
  6. หน้า admin + report + import CSV
  7. Kanban

## ข้อเสนอที่ยังไม่ได้ยืนยัน

| เรื่อง | ข้อเสนอ |
|---|---|
| ชื่อคนในลิขสิทธิ์ | ยังต้องยืนยันการสะกด "Chanrong" และขอความยินยอมจากเพื่อนก่อนเปิด public |

## ขั้นตอนถัดไป

1. ยืนยันชื่อในลิขสิทธิ์และขอความยินยอมจากเพื่อน (ต้องเสร็จก่อนเปิด repo เป็น public แต่ไม่ขวางขั้นตอนถัดไป)
2. ~~เขียน design doc~~ เสร็จแล้ว (`docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md`, อนุมัติแล้ว)
3. ~~เขียน implementation plan และ scaffold slice 1 (Auth / RBAC)~~ เสร็จแล้ว (`docs/superpowers/plans/2026-11-28-slice-1-scaffold-auth.md`) มี scaffold, schema, auth, หน้าจัดการผู้ใช้, seed, test ครบทุกชั้น และ CI
4. ~~เขียน implementation plan และลงมือทำ slice 2 (กิจกรรม + เช็กอิน)~~ เสร็จแล้ว (`docs/superpowers/plans/2026-11-28-slice-2-activities-checkin.md`)
5. ~~เขียน implementation plan และลงมือทำ slice 3 (แต้ม + achievement)~~ เสร็จแล้ว (`docs/superpowers/plans/2026-11-28-slice-3-points-achievements.md`)
6. ~~เขียน implementation plan และลงมือทำ slice 4 (ร้านค้า + คำขอใช้ไอเทม)~~ เสร็จแล้ว (`docs/superpowers/plans/2026-11-29-slice-4-shop-item-requests.md`)
7. ~~เขียน implementation plan และลงมือทำ slice 5 (Leaderboard + รางวัลรายบุคคล)~~ เสร็จแล้ว (`docs/superpowers/plans/2026-11-30-slice-5-leaderboard-individual-awards.md`)
8. ~~เขียน implementation plan และลงมือทำ slice 6 (หน้า admin ที่เหลือ + report + import CSV)~~ เสร็จแล้ว (`docs/superpowers/plans/2026-11-30-slice-6-admin-reports-csv.md`) ใช้ `csv-parse@7.0.3` และ report อยู่ที่ `/reports/*` เพื่อให้ Product Owner เข้าได้
9. ~~เขียน implementation plan และลงมือทำ slice 7 (Kanban + works)~~ เสร็จแล้ว (`docs/superpowers/plans/2026-11-30-slice-7-kanban-works.md`)
10. **ถัดไป:** slice 8 Deploy demo (Vercel + Supabase + workflow "Demo reset" แบบกดรันเอง)
