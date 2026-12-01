# Backlog D — ความถูกต้องในกรณีชนกันพร้อมกัน Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** แก้ backlog หมวด D (D1–D4) ใน `docs/backlog.md`

**Global Constraints:** เหมือน slice 1–7 (ไม่ commit, ไม่มี dependency ใหม่, test ก่อน code)

**วิธี test:** `src/test/race.ts` — transaction หนึ่งแก้แถวแล้วค้างไว้ (`gate`), เรียก service อีกตัว, รอจนมี session รอ lock (`blockedByOrTimeout(pid)` timeout 2 วินาทีเพื่อให้ test ที่ไม่มี lock fail แทนการค้าง), แล้วค่อย commit

## Task 1: D1 achievement ถูกแก้ประเภท/กิจกรรมพร้อมเช็กอินหรือมอบรางวัล
- `updateAchievement` ทำใน transaction: `SELECT … FOR UPDATE` แถว achievement แล้วค่อยเช็กประวัติแต้ม
- `toggleCheckIn` อ่าน achievement ที่ผูกกิจกรรมด้วย `FOR SHARE`
- `awardSpecial` อ่าน achievement ซ้ำใน transaction ด้วย `FOR SHARE` ถ้าไม่ใช่ special แล้ว → `CONFLICT "achievement นี้ถูกแก้ไขระหว่างทำรายการ กรุณาลองใหม่"` และใช้แต้มจากแถวที่อ่านใหม่
- ลำดับ lock: team → achievement (ไม่มีวงวน)

## Task 2: D2 ผู้เล่นถูกปิดใช้งานระหว่างเช็กอิน
- re-check ผู้เล่นใน `toggleCheckIn` ใช้ `FOR SHARE` → รอการแก้ผู้เล่นที่ค้างอยู่ และกันการแก้ใหม่จน commit ผู้เล่นจึงยัง active → จำนวนผู้เล่น ≥ 1

## Task 3: D3 ซื้อพร้อมกับลบไอเทม
- `buyItem` ถ้า `SELECT … FOR UPDATE` ไม่เจอแถว → `NOT_FOUND "ไม่พบไอเทม"`

## Task 4: D4 มอบรางวัลรายบุคคลพร้อมกับลบรางวัล
- `grantIndividualAward` แปลง `23503` → `VALIDATION "ไม่พบรางวัลหรือผู้เล่นที่เลือก อาจถูกลบไปแล้ว"`

## แก้หลัง review
- `updateUser` lock ทีมเดิม/ใหม่ `FOR UPDATE` (เรียง id) ก่อน update ผู้ใช้ — กัน deadlock กับเช็กอิน
- `updateActivity` ใน transaction + `FOR UPDATE` · เช็กอินอ่านกิจกรรม `FOR SHARE`
- `src/test/race.ts`: รอ session ที่ถูก block โดย pid ของ transaction ที่ค้าง (`pg_blocking_pids`) แทนการนับ lock ทั้ง cluster · ผูก `.catch` กับ promise ที่คาดว่า reject ทันที

## Task 5: อัปเดต `docs/backlog.md` + review รอบสุดท้าย
