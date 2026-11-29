export const ITEM_TYPE_LABELS = { common: "ทั่วไป", daily: "รายวัน", special: "พิเศษ" } as const;

// "YYYY-MM-DD" -> "DD/MM/YYYY" without Date, to avoid timezone shifts.
export function formatDate(value: string) {
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
}
