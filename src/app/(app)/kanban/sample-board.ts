/** Static sample cards (fictional people) — the legacy Kanban was a non-persistent mock-up. */
export type SampleCard = { id: number; title: string; owner: string };

export const SAMPLE_BOARD: { column: "Todo" | "Doing" | "Done"; cards: SampleCard[] }[] = [
  {
    column: "Todo",
    cards: [
      { id: 1, title: "ออกแบบหน้าจอเข้าสู่ระบบ", owner: "สมหญิง ใจดี" },
      { id: 2, title: "เขียนแผนการทดสอบ", owner: "วิทยา รุ่งเรือง" },
      { id: 3, title: "เตรียมข้อมูลตัวอย่าง", owner: "กมล ศรีสุข" },
    ],
  },
  {
    column: "Doing",
    cards: [
      { id: 4, title: "สร้างฐานข้อมูลข้อสอบ", owner: "ปิยะ มั่นคง" },
      { id: 5, title: "หน้าจัดการห้องประชุม", owner: "อรุณี แสงทอง" },
      { id: 6, title: "ระบบแจ้งเตือนการยืมอุปกรณ์", owner: "ธนา บุญมา" },
    ],
  },
  {
    column: "Done",
    cards: [
      { id: 7, title: "ประชุมเก็บความต้องการ", owner: "สมหญิง ใจดี" },
      { id: 8, title: "วาด user story map", owner: "วิทยา รุ่งเรือง" },
    ],
  },
];
