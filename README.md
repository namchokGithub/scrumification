# MakulScrum

เว็บแอปเปลี่ยน Scrum ให้เป็นเกมสำหรับค่ายนักศึกษา ผู้เล่นแบ่งเป็นทีม ("มกุล" 0–9) สะสมแต้มจากการเช็กอินกิจกรรมและ achievement แล้วนำไปแลกของในร้านค้าและแข่งบน leaderboard
โปรเจกต์นี้ (เดิมชื่อ Scrumification) กำลัง rewrite จาก CodeIgniter 3 (โค้ดเดิมอยู่ใน `legacy/` ใช้อ้างอิงเท่านั้น) เป็น Next.js fullstack (TypeScript, Drizzle, PostgreSQL, Auth.js)

สถานะ: slice 1 (scaffold, ฐานข้อมูล, Auth / RBAC, หน้าจัดการผู้ใช้) เสร็จแล้ว

เอกสารเพิ่มเติมอยู่ใน `docs/`: `docs/handoff.md` (การตัดสินใจและขั้นตอนถัดไป), `docs/legacy-context.md` (ระบบเดิม), `docs/superpowers/` (design doc และ implementation plan)

## เริ่มบนเครื่อง

ต้องมี Node.js 22 ขึ้นไป, pnpm และ Docker

```bash
cp .env.example .env
pnpm install
pnpm db:up
pnpm db:migrate
DEMO_RESET=true pnpm demo:reset
pnpm dev
```

จากนั้นเปิด http://localhost:3000

## บัญชี demo

ข้อมูลทั้งหมดเป็นข้อมูลสมมติ ไม่เกี่ยวข้องกับบุคคลจริง รหัสผ่านทุกบัญชีคือ `demo1234`

| Username | บทบาท | ทีม |
|---|---|---|
| `demo-player` | ผู้เล่น | มกุล 0 |
| `demo-mentor` | พี่เลี้ยง | มกุล 0 |
| `demo-po` | Product Owner | - |
| `demo-scrummaster` | ScrumMaster | - |

## คำสั่งทดสอบ

```bash
pnpm lint
pnpm typecheck
pnpm test        # unit test (Vitest)
pnpm test:int    # integration test กับ PostgreSQL จริง (ต้องตั้ง TEST_DATABASE_URL)
pnpm test:e2e    # Playwright (ต้องตั้ง E2E_DATABASE_URL และ AUTH_SECRET)
```

`DATABASE_URL`, `TEST_DATABASE_URL` และ `E2E_DATABASE_URL` ต้องเป็นคนละฐานข้อมูลกัน ดูตัวอย่างใน `.env.example`
