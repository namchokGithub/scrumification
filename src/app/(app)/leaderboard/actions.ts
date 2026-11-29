"use server";

import { z } from "zod";
import { setLeaderboardVisible } from "@/features/settings/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

export async function setLeaderboardVisibleAction(visible: boolean): Promise<ActionResult> {
  return runAction(["/leaderboard", "/"], (actor) => setLeaderboardVisible(actor, z.boolean().parse(visible)));
}
