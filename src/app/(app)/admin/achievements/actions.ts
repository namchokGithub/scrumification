"use server";

import { z } from "zod";
import {
  createAchievement,
  deleteAchievement,
  updateAchievement,
} from "@/features/achievements/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const PATHS = ["/admin/achievements", "/"];
const idSchema = z.number().int().positive();
const FIELDS = ["name", "detail", "points", "kind", "activityId"];

function achievementInput(formData: FormData) {
  return Object.fromEntries(FIELDS.map((k) => [k, formData.get(k) ?? ""]));
}

function withValues(r: ActionResult, formData: FormData): ActionResult {
  return r.ok ? r : { ...r, values: achievementInput(formData) as Record<string, string> };
}

export async function createAchievementAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return withValues(
    await runAction(PATHS, async (actor) => {
      await createAchievement(actor, achievementInput(formData));
    }),
    formData,
  );
}

export async function updateAchievementAction(
  id: number,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return withValues(
    await runAction(PATHS, (actor) =>
      updateAchievement(actor, idSchema.parse(id), achievementInput(formData)),
    ),
    formData,
  );
}

export async function deleteAchievementAction(id: number): Promise<ActionResult> {
  return runAction(PATHS, (actor) => deleteAchievement(actor, idSchema.parse(id)));
}
