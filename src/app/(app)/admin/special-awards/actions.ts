"use server";

import { z } from "zod";
import { awardSpecial, revokeSpecial } from "@/features/special-awards/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const PATHS = ["/admin/special-awards", "/"];
const idSchema = z.number().int().positive();

export async function awardSpecialAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const input = {
    teamId: formData.get("teamId") ?? "",
    achievementId: formData.get("achievementId") ?? "",
  };
  const r = await runAction(PATHS, async (actor) => {
    await awardSpecial(actor, input);
  });
  return r.ok ? r : { ...r, values: input as Record<string, string> };
}

export async function revokeSpecialAction(id: number): Promise<ActionResult> {
  return runAction(PATHS, (actor) => revokeSpecial(actor, idSchema.parse(id)));
}
