import { z } from "zod";

export const individualAwardInputSchema = z.object({
  name: z.string({ error: "กรุณากรอกชื่อรางวัล" }).trim().min(1, "กรุณากรอกชื่อรางวัล").max(200, "ชื่อรางวัลยาวเกินไป"),
  detail: z
    .string()
    .nullish()
    .transform((v) => v?.trim() || null)
    .refine((v) => v === null || v.length <= 1000, "รายละเอียดยาวเกินไป"),
});
