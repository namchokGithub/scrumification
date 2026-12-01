import { expect, test } from "vitest";
import { saleStatus, saleStatusText } from "./sale-status";

const daily = {
  type: "daily" as const,
  stock: null,
  dailyLimit: 2,
  saleStartTime: "12:00:00",
  saleEndTime: "13:00:00",
  saleStartDate: null as string | null,
  saleEndDate: null as string | null,
};

test("daily item status follows the Bangkok window, dates and daily limit", () => {
  expect(saleStatus(daily, "2026-12-01", "11:59:59", 0)).toBe("not_yet");
  expect(saleStatus(daily, "2026-12-01", "12:00:00", 0)).toBe("on_sale");
  expect(saleStatus(daily, "2026-12-01", "13:00:01", 0)).toBe("closed_today");
  expect(saleStatus(daily, "2026-12-01", "12:30:00", 2)).toBe("sold_out_today");
  expect(saleStatus({ ...daily, saleStartDate: "2026-12-05", saleEndDate: "2026-12-06" }, "2026-12-01", "12:30:00", 0)).toBe("out_of_dates");
});

test("special and common", () => {
  expect(saleStatus({ ...daily, type: "special", stock: 0, dailyLimit: null }, "2026-12-01", "12:00:00", 0)).toBe("sold_out");
  expect(saleStatus({ ...daily, type: "special", stock: 3, dailyLimit: null }, "2026-12-01", "12:00:00", 0)).toBe("on_sale");
  expect(saleStatus({ ...daily, type: "common", dailyLimit: null }, "2026-12-01", "02:00:00", 0)).toBe("on_sale");
});

test("reason texts tell the player when to come back", () => {
  expect(saleStatusText("not_yet", daily)).toBe("ยังไม่ถึงเวลาขาย (เปิด 12:00)");
  expect(saleStatusText("closed_today", daily)).toBe("หมดเวลาขายวันนี้ (เปิดอีกครั้งพรุ่งนี้ 12:00)");
  expect(saleStatusText("sold_out_today", daily)).toBe("วันนี้ขายหมดแล้ว");
  expect(saleStatusText("out_of_dates", { ...daily, saleStartDate: "2026-12-05", saleEndDate: "2026-12-06" })).toBe(
    "ขายเฉพาะ 05/12/2026 – 06/12/2026",
  );
  expect(saleStatusText("sold_out", daily)).toBe("สินค้าหมด");
  expect(saleStatusText("on_sale", daily)).toBeNull();
});
