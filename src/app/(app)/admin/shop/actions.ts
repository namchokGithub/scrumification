"use server";

import { z } from "zod";
import {
  createShopItem,
  deleteShopItem,
  setShopItemActive,
  updateShopItem,
} from "@/features/shop/items-service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const PATHS = ["/admin/shop", "/shop"];
const idSchema = z.number().int().positive();
const FIELDS = [
  "name", "description", "type", "imagePath", "price", "stock", "dailyLimit",
  "saleStartTime", "saleEndTime", "saleStartDate", "saleEndDate", "expectedStock",
];

function itemInput(formData: FormData) {
  return Object.fromEntries(FIELDS.map((k) => [k, formData.get(k) ?? ""]));
}

function withValues(r: ActionResult, formData: FormData): ActionResult {
  return r.ok ? r : { ...r, values: itemInput(formData) as Record<string, string> };
}

export async function createShopItemAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return withValues(
    await runAction(PATHS, async (actor) => {
      await createShopItem(actor, itemInput(formData));
    }),
    formData,
  );
}

export async function updateShopItemAction(
  id: number,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return withValues(
    await runAction(PATHS, (actor) => updateShopItem(actor, idSchema.parse(id), itemInput(formData))),
    formData,
  );
}

export async function setShopItemActiveAction(id: number, isActive: boolean): Promise<ActionResult> {
  return runAction(PATHS, (actor) => setShopItemActive(actor, idSchema.parse(id), z.boolean().parse(isActive)));
}

export async function deleteShopItemAction(id: number): Promise<ActionResult> {
  return runAction(PATHS, (actor) => deleteShopItem(actor, idSchema.parse(id)));
}
