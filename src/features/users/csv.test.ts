import { expect, test } from "vitest";
import { decodeUtf8, parseUserCsv, type CsvRowError } from "./csv";

// Fictional teams only.
const teams = [
  { id: 11, name: "มกุล 0", displayOrder: 0 },
  { id: 12, name: "มกุล 1", displayOrder: 1 },
];

test("header, BOM, quoted comma, blank line and optional columns", () => {
  const csv =
    "﻿name,username,password,code,team\n\"สมชาย, ใจดี\",somchai,password1,ประธานมกุล,0\n\nสมหญิง,Somying ,password2\n";
  expect(parseUserCsv(csv, teams)).toEqual({
    ok: true,
    rows: [
      { row: 2, name: "สมชาย, ใจดี", username: "somchai", password: "password1", position: "ประธานมกุล", teamId: 11 },
      { row: 4, name: "สมหญิง", username: "somying", password: "password2", position: null, teamId: null },
    ],
  });
});

test("team by name or number; unknown team is an error", () => {
  expect(parseUserCsv("a,u1x,password1,,มกุล 1\n", teams)).toMatchObject({ ok: true, rows: [{ teamId: 12 }] });
  expect(parseUserCsv("a,u1x,password1,,มกุล 1\nb,u2x,password1,,7\n", teams)).toEqual({
    ok: false,
    errors: [{ row: 2, message: "ไม่พบทีม 7" }],
  });
});

test("all row errors are collected with file line numbers", () => {
  const csv = "name,username,password\nก,ab,password1\nข,okuser,short\n,valid1,password1\nง,good,password1,x,0,extra\n";
  const r = parseUserCsv(csv, teams);
  expect(r.ok).toBe(false);
  const errors = (r as { errors: CsvRowError[] }).errors;
  expect(errors.map((e) => e.row)).toEqual([2, 3, 4, 5]);
  expect(errors[0].message).toBe("ชื่อผู้ใช้ต้องเป็น a-z 0-9 . _ - ยาว 3–32 ตัว");
  expect(errors[1].message).toBe("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
  expect(errors[3].message).toBe("ต้องมี 3–5 คอลัมน์: name, username, password, code, team");
});

test("duplicate usernames inside the file (case/space-insensitive)", () => {
  expect(parseUserCsv("a,dup,password1\nb, DUP ,password1\n", teams)).toEqual({
    ok: false,
    errors: [{ row: 2, message: "ชื่อผู้ใช้ dup ซ้ำกับแถว 1" }],
  });
});

test("empty file, unreadable file and too many rows", () => {
  expect(parseUserCsv("name,username,password\n", teams)).toEqual({
    ok: false,
    errors: [{ row: 0, message: "ไม่มีข้อมูลในไฟล์" }],
  });
  expect(parseUserCsv('a,"broken,password1\n', teams)).toEqual({
    ok: false,
    errors: [{ row: 0, message: "อ่านไฟล์ CSV ไม่ได้" }],
  });
  const many = Array.from({ length: 201 }, (_, i) => `n${i},user${i},password1`).join("\n");
  expect(parseUserCsv(many, teams)).toEqual({
    ok: false,
    errors: [{ row: 0, message: "นำเข้าได้ครั้งละไม่เกิน 200 คน" }],
  });
});

test("rows of empty fields (Excel leftovers) are skipped", () => {
  expect(parseUserCsv("a,user1x,password1\n,,,,\n,,\n", teams)).toMatchObject({ ok: true, rows: [{ username: "user1x" }] });
});

test("decodeUtf8 accepts UTF-8 (with BOM) and rejects other encodings", () => {
  expect(decodeUtf8(new TextEncoder().encode("﻿ชื่อ,user"))).toBe("ชื่อ,user");
  // "ก" in TIS-620 / cp874 is the single byte 0xA1 — invalid as UTF-8
  expect(decodeUtf8(new Uint8Array([0xa1, 0x2c, 0x61]))).toBeNull();
});
