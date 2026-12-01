# Backlog B — UX ที่ผู้ใช้เห็นชัด Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** แก้ backlog หมวด B ทั้ง 16 ข้อใน `docs/backlog.md`

**Decisions จากเจ้าของโปรเจกต์ (2026-12-01):**
- B7: admin ยกเลิกเช็กอินที่มีอยู่ของผู้เล่นที่ถูกปิดใช้งานได้ (เช็กอินใหม่ไม่ได้ พี่เลี้ยงทำไม่ได้)
- B8: ปฏิเสธการย่อช่วงวันที่ของกิจกรรม ถ้ามีเช็กอินที่ยังไม่ยกเลิกอยู่นอกช่วงใหม่
- B10: report การเช็กอินใช้ทีมตอนเช็กอิน (จาก ledger) ถ้ากิจกรรมไม่มี achievement ใช้ทีมปัจจุบัน

**Global Constraints:** เหมือน slice 1–7 (ไม่ commit, ไม่มี dependency ใหม่, service ตรวจสิทธิ์, zod ทุก argument, UI ภาษาไทย, test ก่อน code)

## Task 1: กติกาฝั่ง service (B7, B8, B9, B10, B13)
- B7 `toggleCheckIn`: ผู้เล่นที่ `isActive = false` → admin + `intent: "cancel"` ทำได้ (ทั้ง pre-check และ re-check ใต้ lock) กรณีอื่นยังเป็น `VALIDATION "ผู้ใช้นี้เช็กอินไม่ได้"`
- B8 `updateActivity`: ถ้ามีเช็กอิน (ยังไม่ยกเลิก) ที่ `checkin_date` อยู่นอกช่วงใหม่ → `CONFLICT "มีเช็กอินวันที่ {DD/MM/YYYY, …} อยู่นอกช่วงใหม่ ยกเลิกเช็กอินก่อนหรือเลือกช่วงให้ครอบคลุม"` (แสดงไม่เกิน 3 วัน)
- B9 `deleteActivity`: มีเช็กอิน → ข้อความเดิม · มีแค่ achievement ผูก → `CONFLICT "กิจกรรมนี้มี achievement ผูกอยู่ ลบ achievement ก่อนหรือปิดใช้งานกิจกรรมแทน"`
- B10 `activityReport`: ทีม = `team_id` ของแถว ledger `checkin` ของเช็กอินนั้น ถ้าไม่มีใช้ทีมปัจจุบันของผู้เล่น · กรองทีมด้วยค่าเดียวกัน · คอลัมน์หัว "ทีม (ตอนเช็กอิน)"
- B13: unique index `individual_awards_name_unique` · create/update ชน → `CONFLICT "มีรางวัลชื่อนี้แล้ว"`

## Task 2: ร้านค้า (B1, B2, B3)
- B1 `saleStatus(item, today, time, soldToday)` ฟังก์ชันล้วนใน `src/features/shop/sale-status.ts` คืน `"on_sale" | "not_yet" | "closed_today" | "sold_out_today" | "out_of_dates" | "sold_out"` · `listShopForTeam` คืน `status` + `saleStartDate/EndDate` · การ์ดแสดงเหตุผลใต้ปุ่ม: "ยังไม่ถึงเวลาขาย (เปิด HH:MM)", "หมดเวลาขายวันนี้ (เปิดอีกครั้งพรุ่งนี้ HH:MM)", "วันนี้ขายหมดแล้ว", "ขายเฉพาะ DD/MM/YYYY – DD/MM/YYYY", "สินค้าหมด" และแสดงช่วงวันที่ขายถ้ามี
- B2 กด "ซื้อ" เปิด Dialog "ซื้อ {ชื่อ} {n} ชิ้น รวม {n × ราคา} แต้ม?" ปุ่ม "ยืนยันการซื้อ"
- B3 ซื้อไม่สำเร็จ → ช่องจำนวนคงค่าเดิม และ error ของจำนวนแสดงใต้ช่อง

## Task 3: ฟอร์ม admin (B4, B5, B6)
- B4 `AchievementRow.hasHistory` · ฟอร์มแก้: ประเภท/กิจกรรม disabled (ส่งค่าเดิมผ่าน hidden input) + หมายเหตุ "เปลี่ยนประเภทหรือกิจกรรมไม่ได้ เพราะมีประวัติแต้มแล้ว" · ใต้ช่องแต้ม "การแก้แต้มมีผลกับรายการใหม่เท่านั้น" · ไม่แสดงปุ่ม "ลบ" เมื่อมีประวัติ
- B5 `ShopItemRow.hasPurchases` · ประเภท disabled (hidden input) + หมายเหตุ "เปลี่ยนประเภทไม่ได้ เพราะมีการซื้อแล้ว"
- B6 ช่องเวลาขาย `step={1}` และแสดงค่าเต็ม `HH:MM:SS`

## Task 4: อื่นๆ (B11, B12, B14, B15, B16)
- B11 report: ถ้าวันที่ของ `checkedInAt` (Bangkok) ≠ `checkinDate` แสดง "DD/MM/YYYY HH:MM" ในช่องเวลา
- B12 toast "ซ่อน Leaderboard แล้ว" / "เปิด Leaderboard แล้ว"
- B14 login กลับไปหน้าที่ตั้งใจเปิด: `safeCallbackPath(value)` (unit test) เอาเฉพาะ path+query, ต้องขึ้นต้น `/` ไม่ใช่ `//` และไม่ใช่ `/login` ไม่อย่างนั้น `/`
- B15 หัวคอลัมน์ Kanban: จำนวนมีข้อความ sr-only "จำนวนการ์ด" และเว้นวรรค
- B16 `TableCell` ใน `src/components/ui/table.tsx` ตัดบรรทัดได้ (`whitespace-normal break-words`)

## Task 5: อัปเดต `docs/backlog.md` + review รอบสุดท้าย
