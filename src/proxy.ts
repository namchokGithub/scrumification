import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Next 16 statically checks this file for a default or named `proxy` function
// export; a destructured `export const { auth: proxy }` is not recognized.
const { auth } = NextAuth(authConfig);
export default auth;

export const config = {
  matcher: ["/((?!_next/|images/|favicon\\.ico$).*)"],
};
