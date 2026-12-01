"use server";

import { z } from "zod";
import { markDecisionsSeen } from "@/features/shop/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

/** Called by the browser after notifications were shown. No revalidation: they stay visible until the next visit. */
export async function markDecisionsSeenAction(teamId: number, ids: number[]): Promise<ActionResult> {
  return runAction([], (actor) =>
    markDecisionsSeen(actor, z.number().int().positive().parse(teamId), z.array(z.number().int().positive()).max(100).parse(ids)),
  );
}
