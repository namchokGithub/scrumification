import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/auth.config";
import { verifyCredentials } from "@/features/auth/service";

export const { auth, signIn, signOut, handlers } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { username: {}, password: {} },
      authorize: async (c) => {
        const user = await verifyCredentials(
          String(c.username ?? ""),
          String(c.password ?? ""),
        );
        // Only the id goes into the JWT; name and role are loaded per request via getCurrentUser.
        return user ? { id: String(user.id) } : null;
      },
    }),
  ],
});
