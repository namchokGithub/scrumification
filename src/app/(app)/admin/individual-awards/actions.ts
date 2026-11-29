"use server";

import { z } from "zod";
import {
  createIndividualAward,
  deleteIndividualAward,
  grantIndividualAward,
  revokeIndividualGrant,
  updateIndividualAward,
} from "@/features/individual-awards/service";
import type { ActionResult } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

const PATHS = ["/admin/individual-awards", "/leaderboard"];
const idSchema = z.number().int().positive();

const awardInput = (fd: FormData) => ({ name: fd.get("name") ?? "", detail: fd.get("detail") ?? "" });
const withValues = (r: ActionResult, values: Record<string, unknown>): ActionResult =>
  r.ok ? r : { ...r, values: values as Record<string, string> };

export async function createIndividualAwardAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return withValues(
    await runAction(PATHS, async (actor) => {
      await createIndividualAward(actor, awardInput(fd));
    }),
    awardInput(fd),
  );
}

export async function updateIndividualAwardAction(
  id: number,
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  return withValues(
    await runAction(PATHS, (actor) => updateIndividualAward(actor, idSchema.parse(id), awardInput(fd))),
    awardInput(fd),
  );
}

export async function deleteIndividualAwardAction(id: number): Promise<ActionResult> {
  return runAction(PATHS, (actor) => deleteIndividualAward(actor, idSchema.parse(id)));
}

export async function grantIndividualAwardAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const input = { individualAwardId: fd.get("individualAwardId") ?? "", userId: fd.get("userId") ?? "" };
  return withValues(
    await runAction(PATHS, async (actor) => {
      await grantIndividualAward(actor, input);
    }),
    input,
  );
}

export async function revokeIndividualGrantAction(id: number): Promise<ActionResult> {
  return runAction(PATHS, (actor) => revokeIndividualGrant(actor, idSchema.parse(id)));
}
