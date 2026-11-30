import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { teams } from "@/db/schema";
import { DomainError } from "@/lib/errors";
import { pgCode } from "@/lib/pg-error";
import { assertAdmin, type Actor } from "@/lib/permissions";

export const TEAM_IMAGES = Array.from({ length: 10 }, (_, n) => `/images/teams/cluster${n}.png`);

export const teamInputSchema = z.object({
  name: z.string({ error: "กรุณากรอกชื่อทีม" }).trim().min(1, "กรุณากรอกชื่อทีม").max(50, "ชื่อทีมยาวเกินไป"),
  color: z
    .string({ error: "สีไม่ถูกต้อง" })
    .regex(/^#[0-9a-fA-F]{6}$/, "สีไม่ถูกต้อง")
    .transform((c) => c.toLowerCase()),
  imagePath: z.string().refine((p) => TEAM_IMAGES.includes(p), "กรุณาเลือกรูปทีม"),
});

/** Teams are fixed (10); admins only rename and restyle them. */
export async function updateTeam(actor: Actor, id: number, input: unknown): Promise<void> {
  assertAdmin(actor);
  const data = teamInputSchema.parse(input);
  const existing = await db.query.teams.findFirst({ where: eq(teams.id, id) });
  if (!existing) throw new DomainError("NOT_FOUND", "ไม่พบทีม");
  try {
    await db.update(teams).set(data).where(eq(teams.id, id));
  } catch (e) {
    if (pgCode(e) === "23505") throw new DomainError("CONFLICT", "มีทีมชื่อนี้แล้ว");
    throw e;
  }
}
