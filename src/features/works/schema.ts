import { z } from "zod";

export const workInputSchema = z.object({
  name: z
    .string({ error: "กรุณากรอกชื่องาน" })
    .trim()
    .min(1, "กรุณากรอกชื่องาน")
    .max(255, "ชื่องานยาวเกิน 255 ตัวอักษร"),
});
