"use server";

import { z } from "zod";
import {
  createUser,
  deleteUser,
  importUsersCsv,
  setUserActive,
  updateUser,
} from "@/features/users/service";
import { decodeUtf8, FILE_TOO_LARGE, MAX_IMPORT_BYTES } from "@/features/users/csv";
import type { ActionResult } from "@/lib/action-result";
import { DomainError } from "@/lib/errors";
import { assertAdmin } from "@/lib/permissions";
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

export async function importUsersCsvAction(
  _prev: ActionResult<{ created: number }> | null,
  formData: FormData,
): Promise<ActionResult<{ created: number }>> {
  // Check the session and role before looking at the upload.
  return runAction(USERS_PATH, async (actor) => {
    assertAdmin(actor);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new DomainError("VALIDATION", "กรุณาเลือกไฟล์ CSV");
    if (!/\.csv$/i.test(file.name)) throw new DomainError("VALIDATION", "ไฟล์ต้องเป็นนามสกุล .csv");
    if (file.size > MAX_IMPORT_BYTES) throw new DomainError("VALIDATION", FILE_TOO_LARGE);
    const text = decodeUtf8(await file.arrayBuffer());
    if (text === null) {
      throw new DomainError("VALIDATION", "ไฟล์ต้องเข้ารหัส UTF-8 (ใน Excel เลือกบันทึกเป็น \"CSV UTF-8\")");
    }
    return importUsersCsv(actor, text);
  });
}
