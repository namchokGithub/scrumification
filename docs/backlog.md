# Backlog

รายการที่ยังค้าง ลำดับในแต่ละหมวดคือความสำคัญโดยประมาณ (บนสุดควรทำก่อน)
หมวด A–D เดิมแก้แล้ว 2026-12-01 (ดู git log และ plan ใน `docs/superpowers/plans/2026-12-01-backlog-*.md`) เหลือไว้เฉพาะเรื่องที่พักไว้จากการ review

## F. UX/UI (จาก manual test 2026-12-02)

ทำครบแล้ว 2026-12-02: F1 เมนู, F2 หน้าเช็กอิน, F3 ธีม Modern Gaming, F4 ค้นหา/กรองผู้ใช้, F5 Home (achievement แบบ badge, สถานะกิจกรรมวันนี้), F6 ร้านค้า (สรุปคลังด้านบน, เลือกรูปไอเทมจากชุดรูปใน `public/images/items/` ลงทะเบียนใน `src/features/shop/images.ts`), F7 เช็กอินทั้งทีม (`checkInMany` ใน `src/features/activities/checkin.ts`) · เปลี่ยนชื่อแอปเป็น MakulScrum (ชื่อโฟลเดอร์, package และฐานข้อมูลยังเป็น `scrumification`)

## พักไว้จาก review

B-m1–B-m10, C-m1, C-m2, D-m1–D-m3 แก้แล้ว 2026-12-02 เหลือเฉพาะเรื่องที่ยังไม่ถึงเวลาทำ

| #    | เรื่อง                                                                                                                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------- |
| C6   | ถ้าทำ export CSV ต้องกันค่าที่ขึ้นต้นด้วย `=`, `+`, `-`, `@` (formula injection)                                        |
| B-m6 | report ทีมตอนเช็กอินใช้ subquery ต่อแถว (มี test กรณี fallback แล้ว) ถ้าข้อมูลโตจนช้า ให้เปลี่ยนเป็น LATERAL join      |

## E. โค้ดและ test

| #   | เรื่อง                                                                                                                                                                        | มาจาก     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| E1  | `selectClass` อยู่ในไฟล์ฝั่ง client ของ `/admin/achievements` แต่หลายหน้าใช้ (รวมหน้า report) ควรย้ายไป `src/components/ui/`                                                  | slice 6   |
| E2  | `e.flatten()` ของ zod 4 deprecated ใน `toActionError` ควรเปลี่ยนเป็น `z.flattenError(e)`                                                                                      | slice 1   |
| E3  | warning "ESM syntax in a file loaded as CommonJS" ตอนรัน vitest (เปลี่ยนเป็น `vitest.config.mts` หรือใส่ `"type": "module"`)                                                  | slice 1   |
| E4  | NOTICE ของ Postgres และ log `CredentialsSignin` ของ Auth.js ปนใน output ของ test (ไม่ใช่ bug)                                                                                 | slice 1–2 |
| E5  | seed ใช้ `TEAM_COLORS.length / 2` แทนค่าคงที่ที่มีชื่อ (`HISTORY_TEAMS = 5`)                                                                                                  | slice 2   |
| E6  | test ที่ยังหลวม: เช็กอินพร้อมกันตรวจแค่ "อย่างน้อย 6 แถว", test แย่งซื้อไม่ตรวจข้อความฝั่งที่แพ้, ไม่มี test `24:00`/`12:60`, ลำดับรายการกิจกรรม, `updatedAt`                 | slice 2–4 |
| E7  | test ที่ยังขาด: ผู้เล่นเปิด `/shop?team=` ทีมอื่น, พี่เลี้ยงเปิด `/reports/*` (e2e), ผู้เล่นใน test สิทธิ์ของ works, ทุก role เปิด `/kanban`, e2e ฝั่งสำเร็จของรางวัลรายบุคคล | slice 4–7 |
| E8  | e2e ซ่อน/แสดง leaderboard คืนค่าตอนจบเท่านั้น ควรย้ายไป `finally`                                                                                                             | slice 5   |
| E9  | หลาย task เขียน e2e พร้อม UI ไม่มีหลักฐานว่า test เคย fail (slice 5 Task 6, slice 6 Task 5, slice 7 Task 2)                                                                   | slice 5–7 |
