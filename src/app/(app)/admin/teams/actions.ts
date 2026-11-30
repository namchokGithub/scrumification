"use server";

import { z } from "zod";
import { updateTeam } from "@/features/teams/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

export async function updateTeamAction(id: number, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const input = { name: fd.get("name") ?? "", color: fd.get("color") ?? "", imagePath: fd.get("imagePath") ?? "" };
  const r = await runAction(["/admin/teams", "/teams", "/leaderboard", "/"], (actor) =>
    updateTeam(actor, z.number().int().positive().parse(id), input),
  );
  return r.ok ? r : { ...r, values: input as Record<string, string> };
}
