"use server";

import { z } from "zod";
import { buyItem, requestItemUse } from "@/features/shop/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const id = z.number().int().positive();

export async function buyItemAction(
  teamId: number,
  shopItemId: number,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const quantity = formData.get("quantity") ?? "";
  const r = await runAction(["/shop", "/"], async (actor) => {
    await buyItem(actor, { teamId: id.parse(teamId), shopItemId: id.parse(shopItemId), quantity });
  });
  return r.ok ? r : { ...r, values: { quantity: String(quantity) } };
}

export async function requestItemUseAction(teamId: number, shopItemId: number): Promise<ActionResult> {
  return runAction(["/shop", "/admin/item-requests"], async (actor) => {
    await requestItemUse(actor, { teamId: id.parse(teamId), shopItemId: id.parse(shopItemId) });
  });
}
