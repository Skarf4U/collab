"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth, signIn, signOut, unstable_update } from "@/auth";
import { dashboardPath } from "@/lib/auth/dashboardPath";
import {
  GOOGLE_INTENT_COOKIE,
  type GoogleIntent,
} from "@/lib/auth/googleIntent";
import { createBrandForUser } from "@/lib/services/brandAuthService";
import { brandOnboardingSchema } from "@/lib/validation/authSchemas";

export type AuthFormState = { error?: string; success?: string };

/** Narrow a raw form/query value to a billable plan id, or null. */
function parsePlanParam(value: FormDataEntryValue | null): "pro" | "team" | null {
  return value === "pro" || value === "team" ? value : null;
}

export async function startGoogleAuth(
  intent: GoogleIntent,
  plan?: string,
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(GOOGLE_INTENT_COOKIE, intent, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  const planId = parsePlanParam(plan ?? null);
  const brandRedirect = planId
    ? `/brand/onboarding?plan=${planId}`
    : "/brand/onboarding";

  await signIn("google", {
    redirectTo: intent === "brand" ? brandRedirect : dashboardPath("CREATOR"),
  });
}

export async function completeBrandOnboarding(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const session = await auth();
  if (!session?.user || session.user.userType !== "BRAND") {
    return { error: "Sign in as a brand to continue." };
  }
  if (session.user.brandId) {
    redirect(dashboardPath("BRAND"));
  }

  const parsed = brandOnboardingSchema.safeParse({
    companyName: formData.get("companyName"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const result = await createBrandForUser(
    session.user.id,
    parsed.data.companyName,
  );
  if (!result.ok) {
    return { error: result.error };
  }

  await unstable_update({ user: { brandId: result.brandId } });

  const planId = parsePlanParam(formData.get("plan"));
  redirect(
    planId
      ? `/admin/settings/billing?start=${planId}`
      : "/admin/campaigns?onboarding=1",
  );
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
