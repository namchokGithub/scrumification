import type { ShopItemType } from "./schema";

export type SaleStatus = "on_sale" | "not_yet" | "closed_today" | "sold_out_today" | "out_of_dates" | "sold_out";

type SaleFields = {
  type: ShopItemType;
  stock: number | null;
  dailyLimit: number | null;
  saleStartTime: string | null;
  saleEndTime: string | null;
  saleStartDate: string | null;
  saleEndDate: string | null;
};

const hhmm = (t: string | null) => (t ?? "").slice(0, 5);

/** Why an item can or can't be bought right now (today/time are Bangkok "YYYY-MM-DD" / "HH:MM:SS"). */
export function saleStatus(item: SaleFields, today: string, time: string, soldToday: number): SaleStatus {
  if (item.type === "special") return (item.stock ?? 0) > 0 ? "on_sale" : "sold_out";
  if (item.type === "common") return "on_sale";
  if ((item.saleStartDate && today < item.saleStartDate) || (item.saleEndDate && today > item.saleEndDate)) {
    return "out_of_dates";
  }
  if (time < item.saleStartTime!) return "not_yet";
  if (time > item.saleEndTime!) return "closed_today";
  if (soldToday >= item.dailyLimit!) return "sold_out_today";
  return "on_sale";
}

/** today: Bangkok "YYYY-MM-DD", to tell the last sale day and which side of the date range we're on. */
export function saleStatusText(status: SaleStatus, item: SaleFields, today: string): string | null {
  const lastDay = item.saleEndDate === today;
  switch (status) {
    case "not_yet":
      return `ยังไม่ถึงเวลาขาย (เปิด ${hhmm(item.saleStartTime)})`;
    case "closed_today":
      return lastDay
        ? "หมดเวลาขายวันนี้ (วันนี้เป็นวันสุดท้าย)"
        : `หมดเวลาขายวันนี้ (เปิดอีกครั้งพรุ่งนี้ ${hhmm(item.saleStartTime)})`;
    case "sold_out_today":
      return lastDay ? "วันนี้ขายหมดแล้ว (วันนี้เป็นวันสุดท้าย)" : "วันนี้ขายหมดแล้ว";
    case "out_of_dates":
      // The date range itself is shown in the item's conditions.
      return item.saleStartDate && today < item.saleStartDate ? "ยังไม่ถึงช่วงวันที่ขาย" : "หมดช่วงวันที่ขายแล้ว";
    case "sold_out":
      return "สินค้าหมด";
    default:
      return null;
  }
}
