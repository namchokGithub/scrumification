"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { safeCallbackPath } from "@/lib/callback-path";

export type LoginState = { ok: false; error: string } | null;

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirectTo: safeCallbackPath(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return { ok: false, error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" };
      }
      // e.g. CallbackRouteError when the DB is unreachable: do not blame the user's input.
      console.error("loginAction failed", error);
      return { ok: false, error: "เกิดข้อผิดพลาด กรุณาลองใหม่" };
    }
    // The successful sign-in redirect is thrown as an error: let Next handle it.
    throw error;
  }
  return null;
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
