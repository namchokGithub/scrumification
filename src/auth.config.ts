import type { NextAuthConfig } from "next-auth";

// Edge-safe config shared with src/proxy.ts: must not import the DB or bcrypt.
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) token.sub = String(user.id);
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      if (pathname === "/login" || pathname.startsWith("/api/auth/")) return true;
      return !!auth;
    },
  },
} satisfies NextAuthConfig;
