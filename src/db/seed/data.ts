import type { Role } from "@/db/schema";

export const DEMO_PASSWORD = "demo1234";

export const TEAM_COLORS = [
  "#e11d48", "#ea580c", "#ca8a04", "#16a34a", "#0d9488",
  "#0284c7", "#4f46e5", "#9333ea", "#c026d3", "#475569",
] as const;

// Fictional names only.
export const FIRST_NAMES = [
  "สมชาย", "สมหญิง", "ประเสริฐ", "วิไล", "กมล", "นภา", "ชัยวัฒน์", "รัตนา", "อนุชา", "สุดา",
  "พิชัย", "มาลี", "ธนากร", "จันทร์เพ็ญ", "วีระ", "ศิริพร", "ปกรณ์", "อรทัย", "สุรชัย", "พิมพ์ใจ",
] as const;

export const LAST_NAMES = [
  "ใจดี", "รักเรียน", "สุขสันต์", "แสงทอง", "บุญมา", "ศรีสุข", "วงศ์ไทย", "มั่นคง", "เจริญผล", "พงษ์สุวรรณ",
  "ทองดี", "สายชล", "ปัญญาดี", "ชูใจ", "เกียรติกุล", "ลิขิตชัย", "นามสมมติ", "อินทรา", "คงเพ็ชร", "ธรรมรักษ์",
] as const;

export type DemoAccount = {
  username: string;
  name: string;
  role: Role;
  teamDisplayOrder: number | null;
  position: string | null;
};

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { username: "demo-player", name: "ผู้เล่นตัวอย่าง", role: "player", teamDisplayOrder: 0, position: null },
  { username: "demo-mentor", name: "พี่เลี้ยงตัวอย่าง", role: "mentor", teamDisplayOrder: 0, position: null },
  { username: "demo-po", name: "Product Owner ตัวอย่าง", role: "product_owner", teamDisplayOrder: null, position: null },
  { username: "demo-scrummaster", name: "ScrumMaster ตัวอย่าง", role: "scrum_master", teamDisplayOrder: null, position: null },
];

export const DEMO_ACTIVITIES = [
  { name: "ลงทะเบียนเข้าค่าย", startTime: "00:00:00", endTime: "23:59:59", isActive: true },
  { name: "Daily Scrum", startTime: "08:30:00", endTime: "09:30:00", isActive: true },
  { name: "กิจกรรมกลุ่มสัมพันธ์", startTime: "00:00:00", endTime: "23:59:59", isActive: true },
  { name: "กิจกรรมที่ยกเลิก", startTime: "13:00:00", endTime: "15:00:00", isActive: false },
] as const;

export const DEMO_ACHIEVEMENTS = [
  { name: "ลงทะเบียนครบ", kind: "activity", activity: "ลงทะเบียนเข้าค่าย", points: 100, detail: "ลงทะเบียนเข้าค่ายครบทุกคน" },
  { name: "เข้าร่วม Daily Scrum", kind: "activity", activity: "Daily Scrum", points: 50, detail: "เข้าร่วม Daily Scrum ตรงเวลา" },
  { name: "สามัคคีกลุ่ม", kind: "activity", activity: "กิจกรรมกลุ่มสัมพันธ์", points: 80, detail: "ร่วมกิจกรรมกลุ่มสัมพันธ์" },
  { name: "ทีมนำเสนอยอดเยี่ยม", kind: "special", activity: null, points: 200, detail: "นำเสนองานได้โดดเด่น" },
  { name: "ช่วยเหลือทีมอื่น", kind: "special", activity: null, points: 100, detail: "ช่วยเหลือทีมอื่นในค่าย" },
] as const;

/** Teams (by display order) that receive the seeded "ทีมนำเสนอยอดเยี่ยม" award. */
export const DEMO_AWARDED_TEAMS = [0, 2] as const;

export const DEMO_SHOP_ITEMS = [
  { name: "บัตรผ่านด่วน", type: "common", price: 30, description: "ข้ามคิวกิจกรรมได้ 1 ครั้ง" },
  { name: "ขนมว่างประจำทีม", type: "common", price: 50, description: "ขนมสำหรับทั้งทีม 1 รอบ" },
  { name: "สิทธิ์เลือกงานก่อน", type: "daily", price: 80, description: "เลือกหัวข้องานก่อนทีมอื่น", dailyLimit: 3, saleStartTime: "00:00:00", saleEndTime: "23:59:59" },
  { name: "ตั๋วเลื่อนส่งงาน", type: "daily", price: 120, description: "เลื่อนส่งงานได้ 1 วัน", dailyLimit: 2, saleStartTime: "12:00:00", saleEndTime: "13:00:00" },
  { name: "ไอเทมลับ", type: "special", price: 300, description: "ไอเทมลับจากผู้จัดค่าย", stock: 2 },
  { name: "คำใบ้พิเศษ", type: "special", price: 150, description: "คำใบ้สำหรับภารกิจพิเศษ", stock: 5 },
] as const;

export const DEMO_INDIVIDUAL_AWARDS = [
  { name: "ผู้นำยอดเยี่ยม", detail: "นำทีมได้โดดเด่นตลอดค่าย", winners: ["p0-1", "p2-1"] },
  { name: "นักแก้ปัญหา", detail: "แก้ปัญหาให้ทีมได้รวดเร็ว", winners: ["p3-2"] },
  { name: "ขวัญใจเพื่อน", detail: "เป็นที่รักของเพื่อนร่วมค่าย", winners: ["demo-player"] },
] as const;

export const DEMO_WORKS = ["ระบบทำข้อสอบออนไลน์", "ระบบจองห้องประชุม", "ระบบยืมคืนอุปกรณ์", "เว็บไซต์ประชาสัมพันธ์ค่าย"] as const;
