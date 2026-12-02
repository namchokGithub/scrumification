"use server";

import { z } from "zod";
import { checkInMany, toggleCheckIn } from "@/features/activities/checkin";
import { isRealDate } from "@/features/activities/schema";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const idSchema = z.number().int().positive();
const intentSchema = z.enum(["check_in", "cancel"]);
const dateSchema = z.string().refine(isRealDate).nullable();

export async function toggleCheckInAction(
  activityId: number,
  userId: number,
  date: string | null,
  intent: "check_in" | "cancel",
): Promise<ActionResult<{ status: "checked_in" | "cancelled" }>> {
  return runAction(["/check-in", "/"], async (actor) => {
    const d = dateSchema.parse(date);
    const input = {
      activityId: idSchema.parse(activityId),
      userId: idSchema.parse(userId),
      intent: intentSchema.parse(intent),
      ...(d !== null ? { date: d } : {}),
    };
    const { status } = await toggleCheckIn(actor, input);
    return { status };
  });
}

export async function checkInManyAction(
  activityId: number,
  teamId: number,
  userIds: number[],
  date: string | null,
): Promise<ActionResult<{ checkedIn: number; skipped: number }>> {
  return runAction(["/check-in", "/"], async (actor) => {
    const d = dateSchema.parse(date);
    const { checkedIn, skipped } = await checkInMany(actor, {
      activityId,
      teamId,
      userIds,
      ...(d !== null ? { date: d } : {}),
    });
    return { checkedIn, skipped };
  });
}
