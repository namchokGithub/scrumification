"use server";

import { z } from "zod";
import { createWork, deleteWork, updateWork } from "@/features/works/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const PATH = "/admin/works";
const idSchema = z.number().int().positive();
const workInput = (fd: FormData) => ({ name: fd.get("name") ?? "" });
const withValues = (r: ActionResult, fd: FormData): ActionResult =>
  r.ok ? r : { ...r, values: workInput(fd) as Record<string, string> };

export async function createWorkAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return withValues(
    await runAction(PATH, async (actor) => {
      await createWork(actor, workInput(fd));
    }),
    fd,
  );
}

export async function updateWorkAction(id: number, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return withValues(await runAction(PATH, (actor) => updateWork(actor, idSchema.parse(id), workInput(fd))), fd);
}

export async function deleteWorkAction(id: number): Promise<ActionResult> {
  return runAction(PATH, (actor) => deleteWork(actor, idSchema.parse(id)));
}
