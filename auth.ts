import { cookies } from "next/headers";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { authConfig } from "./auth.config";
import {
  findOrCreateBrandFromGoogle,
  findOrCreateCreatorFromGoogle,
} from "@/lib/services/googleAuthService";
import {
  GOOGLE_INTENT_COOKIE,
  parseGoogleIntent,
} from "@/lib/auth/googleIntent";
import { e2eCredentialsProvider } from "@/lib/auth/e2eCredentialsProvider";

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    /**
     * Runs in the Node runtime (this config powers the route handlers, not the
     * edge proxy). For Google sign-ins we resolve the app user ourselves since
     * there is no database adapter, then stamp the result onto `user` so the
     * shared `jwt` callback in auth.config.ts picks it up.
     */
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;

      const email = profile?.email ?? user.email;
      if (!email) return false;

      const cookieStore = await cookies();
      const intent = parseGoogleIntent(
        cookieStore.get(GOOGLE_INTENT_COOKIE)?.value,
      );
      cookieStore.delete(GOOGLE_INTENT_COOKIE);

      const name = profile?.name ?? user.name ?? null;
      const result =
        intent === "creator"
          ? await findOrCreateCreatorFromGoogle({ email, name })
          : await findOrCreateBrandFromGoogle({ email, name });

      if (!result.ok) {
        const signinPath =
          intent === "creator" ? "/creator/signin" : "/brand/signin";
        return `${signinPath}?error=${encodeURIComponent(
          "That email is already registered with a different account type.",
        )}`;
      }

      const dbUser = result.user;
      user.id = dbUser.id;
      user.email = dbUser.email;
      user.name = dbUser.name ?? undefined;
      user.userType = dbUser.userType;
      user.brandId = dbUser.brandId ?? undefined;

      return true;
    },
  },
  providers: [
    Google({
      authorization: { params: { prompt: "select_account" } },
    }),
    ...(process.env.E2E_TEST_MODE === "true" ? [e2eCredentialsProvider] : []),
  ],
});
