import { ZodError } from "zod";
import { CsvImportError, DomainError } from "./errors";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]>; values?: Record<string, string> };

export function toActionError(e: unknown): ActionResult<never> {
  if (e instanceof CsvImportError) {
    return {
      ok: false,
      error: e.message,
      fieldErrors: { csv: e.errors.map((x) => (x.row > 0 ? `แถว ${x.row}: ${x.message}` : x.message)) },
    };
  }
  if (e instanceof DomainError) return { ok: false, error: e.message };
  if (e instanceof ZodError) {
    return {
      ok: false,
      error: "ข้อมูลไม่ถูกต้อง",
      fieldErrors: e.flatten().fieldErrors as Record<string, string[]>,
    };
  }
  console.error(e);
  return { ok: false, error: "เกิดข้อผิดพลาด กรุณาลองใหม่" };
}
