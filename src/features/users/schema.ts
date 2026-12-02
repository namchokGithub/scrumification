import { z } from "zod";
import { userRole } from "@/db/schema";
import { normalizeUsername } from "@/lib/username";

const teamId = z.preprocess(
  (v) => (v === "" || v === undefined ? null : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v),
  z.number({ error: "ทีมไม่ถูกต้อง" }).int("ทีมไม่ถูกต้อง").nullable(),
);

const baseShape = {
  name: z.string().trim().min(1, "กรุณากรอกชื่อ").max(100, "ชื่อยาวเกิน 100 ตัวอักษร"),
  username: z
    .string()
    .transform(normalizeUsername)
    .pipe(z.string().regex(/^[a-z0-9._-]{3,32}$/, "ชื่อผู้ใช้ต้องเป็น a-z 0-9 . _ - ยาว 3–32 ตัว")),
  role: z.enum(userRole.enumValues, { error: "role ไม่ถูกต้อง" }),
  teamId,
  position: z
    .string()
    .trim()
    .max(50, "ตำแหน่งยาวเกิน 50 ตัวอักษร")
    .nullish()
    .transform((v) => (v ? v : null)),
};

const PASSWORD_MSG = "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร";
const PASSWORD_BLANK_MSG = "รหัสผ่านต้องไม่เป็นช่องว่างล้วน";
const notBlank = (p: string) => p.trim().length > 0;
const PASSWORD_MAX_MSG = "รหัสผ่านยาวเกินไป (สูงสุด 72 ไบต์)";
// bcrypt only uses the first 72 bytes
const maxBytes = (p: string) => new TextEncoder().encode(p).length <= 72;

function checkTeam(v: { role: string; teamId: number | null }, ctx: z.RefinementCtx) {
  if (v.role === "mentor" && v.teamId === null) {
    ctx.addIssue({ code: "custom", path: ["teamId"], message: "พี่เลี้ยงต้องมีทีม" });
  } else if (v.role !== "player" && v.role !== "mentor" && v.teamId !== null) {
    ctx.addIssue({ code: "custom", path: ["teamId"], message: "role นี้ต้องไม่มีทีม" });
  }
}

export const createUserSchema = z
  .object({ ...baseShape, password: z.string().min(8, PASSWORD_MSG).refine(notBlank, PASSWORD_BLANK_MSG).refine(maxBytes, PASSWORD_MAX_MSG) })
  .superRefine(checkTeam);

// Empty password = keep the current one.
export const updateUserSchema = z
  .object({
    ...baseShape,
    password: z
      .string()
      .optional()
      .refine((v) => !v || v.length >= 8, PASSWORD_MSG)
      .refine((v) => !v || notBlank(v), PASSWORD_BLANK_MSG)
      .refine((v) => !v || maxBytes(v), PASSWORD_MAX_MSG)
      .transform((v) => (v ? v : undefined)),
  })
  .superRefine(checkTeam);

export type CreateUserInput = z.output<typeof createUserSchema>;
