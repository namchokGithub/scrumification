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
  return runAction(["/shop", "/"], async (actor) => {
    await buyItem(actor, {
      teamId: id.parse(teamId),
      shopItemId: id.parse(shopItemId),
      quantity: formData.get("quantity") ?? "",
    });
  });
}

export async function requestItemUseAction(teamId: number, shopItemId: number): Promise<ActionResult> {
  return runAction(["/shop", "/admin/item-requests"], async (actor) => {
    await requestItemUse(actor, { teamId: id.parse(teamId), shopItemId: id.parse(shopItemId) });
  });
}
