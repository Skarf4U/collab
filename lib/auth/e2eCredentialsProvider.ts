import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signinSchema } from "@/lib/validation/authSchemas";

/**
 * Dev-only credentials provider for Playwright E2E tests. Never registered in
 * production — see auth.ts.
 */
export const e2eCredentialsProvider = Credentials({
  id: "credentials",
  credentials: {
    email: { label: "Email", type: "email" },
    password: { label: "Password", type: "password" },
  },
  async authorize(credentials) {
    const parsed = signinSchema.safeParse(credentials);
    if (!parsed.success) return null;

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { creatorProfile: true },
    });
    if (!user?.passwordHash || user.userType !== "BRAND" || !user.brandId) {
      return null;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name ?? undefined,
      userType: user.userType,
      brandId: user.brandId,
    };
  },
});
