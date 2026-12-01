# Backlog C — CSV import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** แก้ backlog หมวด C ใน `docs/backlog.md` (C1–C5) · C6 ยังไม่มี export จึงคงเป็นหมายเหตุ

**Global Constraints:** เหมือน slice 1–7 (ไม่ commit, ไม่มี dependency ใหม่, test ก่อน code, UI ภาษาไทย)

## Task 1: `parseUserCsv` (`src/features/users/csv.ts`)
- C1 แถวแรกที่ทุกช่องเป็นชื่อคอลัมน์ (name, username, password, code, team ไม่สนตัวพิมพ์) = หัวตาราง ต้องเรียงตรง `name, username, password[, code[, team]]` ไม่อย่างนั้น error แถว 1 "หัวตารางต้องเรียงเป็น name, username, password, code, team (code กับ team ไม่บังคับ)"
- C2 parse ไม่ได้ → บอกบรรทัด: quote ไม่ปิด → บรรทัดถัดจาก record สุดท้ายที่อ่านได้ "เครื่องหมายคำพูด (\") ไม่ได้ปิด" · error อื่นของ csv-parse ที่มี `lines` → "อ่านแถวนี้ไม่ได้ ตรวจเครื่องหมายคำพูด (\")" · ไม่มีเลขบรรทัด → ข้อความเดิม
- C3 เลขแถว = บรรทัดแรกของ record (คำนวณจาก `raw` และ `info.lines`)
- C4 `trim: false` แล้วตัดช่องว่างเองทุกช่องยกเว้น password · ข้าม record ที่ทุกช่องว่าง (หลังตัดช่องว่าง) เอง

## Task 2: `importUsersCsvAction` ตรวจสิทธิ์ก่อนตรวจไฟล์ (C5)
- ย้ายการตรวจไฟล์เข้าไปใน `runAction` หลัง `assertAdmin(actor)` โยน `DomainError("VALIDATION", …)` ข้อความเดิม

## แก้หลัง review
- หัวตาราง: ขึ้นต้น `name` หรือมีชื่อคอลัมน์ ≥ 2 ช่อง (ตัดช่องว่างท้าย) → ต้องเรียงตรง
- กลับไปใช้ `trim: true` (ช่องว่างในเครื่องหมายคำพูดคงอยู่) แทนการตัดเองยกเว้น password
- แปลง CRLF → LF ก่อน parse · บรรทัดของ quote ไม่ปิดคำนวณจาก `err.raw` + `err.lines`

## Task 3: อัปเดต `docs/backlog.md` + review รอบสุดท้าย
