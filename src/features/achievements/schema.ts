import { z } from "zod";

const POINTS_MESSAGE = "แต้มต้องเป็นจำนวนเต็ม 1–100000";

/** Accepts a number, a numeric string from a form, or "" / null for "none". */
const optionalId = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((v, ctx) => {
    if (v === "" || v === null || v === undefined) return null;
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isInteger(n) || n <= 0) {
      ctx.addIssue({ code: "custom", message: "กิจกรรมไม่ถูกต้อง" });
      return z.NEVER;
    }
    return n;
  });

export const achievementInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "กรุณากรอกชื่อ achievement")
      .max(200, "ชื่อ achievement ยาวเกินไป"),
    detail: z
      .string()
      .nullish()
      .transform((v) => v?.trim() || null)
      .refine((v) => v === null || v.length <= 1000, "รายละเอียดยาวเกินไป"),
    points: z.coerce
      .number({ message: POINTS_MESSAGE })
      .int(POINTS_MESSAGE)
      .min(1, POINTS_MESSAGE)
      .max(100000, POINTS_MESSAGE),
    kind: z.enum(["activity", "special"], { message: "กรุณาเลือกประเภท" }),
    activityId: optionalId,
  })
  .superRefine((v, ctx) => {
    if (v.kind === "activity" && v.activityId === null) {
      ctx.addIssue({ code: "custom", path: ["activityId"], message: "กรุณาเลือกกิจกรรม" });
    }
    if (v.kind === "special" && v.activityId !== null) {
      ctx.addIssue({ code: "custom", path: ["activityId"], message: "รางวัลพิเศษต้องไม่ผูกกับกิจกรรม" });
    }
  });

export type AchievementInput = z.output<typeof achievementInputSchema>;
