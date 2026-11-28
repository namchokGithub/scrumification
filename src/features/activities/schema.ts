import { z } from "zod";

const DATE_MSG = "วันที่ไม่ถูกต้อง";
const TIME_MSG = "เวลาไม่ถูกต้อง";

export const isRealDate = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
};

const date = z.string({ error: DATE_MSG }).refine(isRealDate, DATE_MSG);

const time = z
  .string({ error: TIME_MSG })
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, TIME_MSG)
  .transform((t) => (t.length === 5 ? `${t}:00` : t));

export const activityInputSchema = z
  .object({
    name: z
      .string({ error: "กรุณากรอกชื่อกิจกรรม" })
      .trim()
      .min(1, "กรุณากรอกชื่อกิจกรรม")
      .max(200, "ชื่อกิจกรรมยาวเกิน 200 ตัวอักษร"),
    startDate: date,
    endDate: date,
    startTime: time,
    endTime: time,
  })
  .superRefine((v, ctx) => {
    // ISO date / zero-padded time strings compare correctly as text
    if (v.startDate > v.endDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม" });
    }
    if (v.startTime >= v.endTime) {
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม" });
    }
  });

export type ActivityInput = z.output<typeof activityInputSchema>;
