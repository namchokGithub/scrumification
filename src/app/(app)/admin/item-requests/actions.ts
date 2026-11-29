"use server";

import { z } from "zod";
import { decideItemUse } from "@/features/shop/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const PATHS = ["/admin/item-requests", "/shop", "/"];

export async function decideItemUseAction(
  id: number,
  decision: "approved" | "rejected",
  reason: string | null,
): Promise<ActionResult> {
  return runAction(PATHS, (actor) =>
    decideItemUse(actor, z.number().int().positive().parse(id), {
      decision: z.enum(["approved", "rejected"]).parse(decision),
      reason: z.string().max(500).nullable().parse(reason),
    }),
  );
}
