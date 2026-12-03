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
  const today = "2026-12-01";
  expect(saleStatusText("not_yet", daily, today)).toBe("ยังไม่ถึงเวลาขาย (เปิด 12:00)");
  expect(saleStatusText("closed_today", daily, today)).toBe("หมดเวลาขายวันนี้ (เปิดอีกครั้งพรุ่งนี้ 12:00)");
  expect(saleStatusText("sold_out_today", daily, today)).toBe("วันนี้ขายหมดแล้ว");
  expect(saleStatusText("sold_out", daily, today)).toBe("สินค้าหมด");
  expect(saleStatusText("on_sale", daily, today)).toBeNull();
});

test("B-m1: on the last sale day there is no 'tomorrow'", () => {
  const lastDay = { ...daily, saleEndDate: "2026-12-01" };
  expect(saleStatusText("closed_today", lastDay, "2026-12-01")).toBe("หมดเวลาขายวันนี้ (วันนี้เป็นวันสุดท้าย)");
  expect(saleStatusText("sold_out_today", lastDay, "2026-12-01")).toBe("วันนี้ขายหมดแล้ว (วันนี้เป็นวันสุดท้าย)");
});

test("B-m2: out-of-dates reason doesn't repeat the dates already shown in the conditions", () => {
  const ranged = { ...daily, saleStartDate: "2026-12-05", saleEndDate: "2026-12-06" };
  expect(saleStatusText("out_of_dates", ranged, "2026-12-01")).toBe("ยังไม่ถึงช่วงวันที่ขาย");
  expect(saleStatusText("out_of_dates", ranged, "2026-12-07")).toBe("หมดช่วงวันที่ขายแล้ว");
});
