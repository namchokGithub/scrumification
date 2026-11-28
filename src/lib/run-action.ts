import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/lib/session";
import type { CurrentUser } from "@/features/auth/service";

export async function runAction<T = void>(
  revalidate: string | string[],
  fn: (actor: CurrentUser) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const actor = await getCurrentUser();
    if (!actor) return { ok: false, error: "กรุณาเข้าสู่ระบบใหม่" };
    const data = await fn(actor);
    for (const path of Array.isArray(revalidate) ? revalidate : [revalidate]) {
      revalidatePath(path);
    }
    return { ok: true, data };
  } catch (e) {
    return toActionError(e);
  }
}
