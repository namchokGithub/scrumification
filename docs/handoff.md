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
| Deployment | Vercel + Neon (PostgreSQL) |
| Testing | Vitest (game logic, unit) + Playwright (E2E) + GitHub Actions |
| Project Testing Policy ใน `AGENTS.md` | ยังไม่ได้กำหนดว่า agent เขียนหรือรัน test ได้แค่ไหน |
| Data model | เก็บแต้มเป็น ledger (`point_transactions`) แทน `raw_point` / `used_point` |
| ชื่อคนในลิขสิทธิ์ | ยังต้องยืนยันการสะกด "Chanrong" และขอความยินยอมจากเพื่อนก่อนเปิด public |

## ขั้นตอนถัดไป

1. ยืนยันข้อเสนอในตารางด้านบน
2. เขียน design doc (`docs/superpowers/specs/YYYY-MM-DD-nextjs-rewrite-design.md`) แล้วให้เจ้าของโปรเจกต์อนุมัติ
3. เขียน implementation plan จาก design doc
4. scaffold Next.js และเริ่ม slice แรก (Auth / RBAC)
