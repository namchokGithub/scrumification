"use server";

import { z } from "zod";
import {
  createUser,
  deleteUser,
  setUserActive,
  updateUser,
} from "@/features/users/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const USERS_PATH = "/admin/users";

function userInput(formData: FormData) {
  return Object.fromEntries(
    ["name", "username", "password", "role", "teamId", "position"].map((k) => [
      k,
      formData.get(k) ?? "",
    ]),
  );
}

// Echo submitted values on failure so the form keeps them; never the password.
function withValues(r: ActionResult, formData: FormData): ActionResult {
  if (r.ok) return r;
  const input = userInput(formData);
  delete input.password;
  return { ...r, values: input as Record<string, string> };
}

export async function createUserAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return withValues(
    await runAction(USERS_PATH, async (actor) => {
      await createUser(actor, userInput(formData));
    }),
    formData,
  );
}

export async function updateUserAction(
  id: number,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return withValues(
    await runAction(USERS_PATH, (actor) => updateUser(actor, idSchema.parse(id), userInput(formData))),
    formData,
  );
}

const idSchema = z.number().int().positive();
const activeSchema = z.boolean();

export async function setUserActiveAction(id: number, isActive: boolean): Promise<ActionResult> {
  return runAction(USERS_PATH, async (actor) => {
    await setUserActive(actor, idSchema.parse(id), activeSchema.parse(isActive));
  });
}

export async function deleteUserAction(id: number): Promise<ActionResult> {
  return runAction(USERS_PATH, async (actor) => {
    await deleteUser(actor, idSchema.parse(id));
  });
}
