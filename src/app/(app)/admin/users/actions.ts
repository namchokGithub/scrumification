"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createUser,
  deleteUser,
  setUserActive,
  updateUser,
} from "@/features/users/service";
import { toActionError, type ActionResult } from "@/lib/action-result";
import type { Actor } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

async function run(fn: (actor: Actor) => Promise<void>): Promise<ActionResult> {
  try {
    const actor = await getCurrentUser();
    if (!actor) return { ok: false, error: "กรุณาเข้าสู่ระบบใหม่" };
    await fn(actor);
    revalidatePath("/admin/users");
    return { ok: true, data: undefined };
  } catch (e) {
    return toActionError(e);
  }
}

function userInput(formData: FormData) {
  return Object.fromEntries(
    ["name", "username", "password", "role", "teamId", "position"].map((k) => [
      k,
      formData.get(k) ?? "",
    ]),
  );
}

export async function createUserAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return run(async (actor) => {
    await createUser(actor, userInput(formData));
  });
}

export async function updateUserAction(
  id: number,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return run((actor) => updateUser(actor, idSchema.parse(id), userInput(formData)));
}

const idSchema = z.number().int().positive();
const activeSchema = z.boolean();

export async function setUserActiveAction(id: number, isActive: boolean): Promise<ActionResult> {
  return run(async (actor) => {
    await setUserActive(actor, idSchema.parse(id), activeSchema.parse(isActive));
  });
}

export async function deleteUserAction(id: number): Promise<ActionResult> {
  return run(async (actor) => {
    await deleteUser(actor, idSchema.parse(id));
  });
}
