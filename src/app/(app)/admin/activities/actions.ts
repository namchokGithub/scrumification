"use server";

import { z } from "zod";
import {
  createActivity,
  deleteActivity,
  setActivityActive,
  updateActivity,
} from "@/features/activities/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const PATHS = ["/admin/activities", "/check-in", "/"];
const idSchema = z.number().int().positive();
const activeSchema = z.boolean();

function activityInput(formData: FormData) {
  return Object.fromEntries(
    ["name", "startDate", "endDate", "startTime", "endTime"].map((k) => [
      k,
      formData.get(k) ?? "",
    ]),
  );
}

function withValues(r: ActionResult, formData: FormData): ActionResult {
  return r.ok ? r : { ...r, values: activityInput(formData) as Record<string, string> };
}

export async function createActivityAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return withValues(
    await runAction(PATHS, async (actor) => {
      await createActivity(actor, activityInput(formData));
    }),
    formData,
  );
}

export async function updateActivityAction(
  id: number,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return withValues(
    await runAction(PATHS, (actor) =>
      updateActivity(actor, idSchema.parse(id), activityInput(formData)),
    ),
    formData,
  );
}

export async function setActivityActiveAction(
  id: number,
  isActive: boolean,
): Promise<ActionResult> {
  return runAction(PATHS, (actor) =>
    setActivityActive(actor, idSchema.parse(id), activeSchema.parse(isActive)),
  );
}

export async function deleteActivityAction(id: number): Promise<ActionResult> {
  return runAction(PATHS, (actor) => deleteActivity(actor, idSchema.parse(id)));
}
