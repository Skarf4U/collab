"use server";

import { auth, unstable_update } from "@/auth";
import {
  updateBrandCompanyName,
  updateUserDisplayName,
} from "@/lib/services/brandSettingsService";
import {
  updateCompanyNameSchema,
  updateDisplayNameSchema,
} from "@/lib/validation/settingsSchemas";

export type SettingsFormState = { error?: string; success?: string };

export async function updateDisplayNameAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const session = await auth();
  if (!session?.user?.id || session.user.userType !== "BRAND") {
    return { error: "Sign in as a brand to continue." };
  }

  const parsed = updateDisplayNameSchema.safeParse({
    name: formData.get("name"),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const result = await updateUserDisplayName(
    session.user.id,
    parsed.data.name,
  );
  if (!result.ok) {
    return { error: result.error };
  }

  await unstable_update({ user: { name: parsed.data.name } });

  return { success: "Name updated." };
}

export async function updateCompanyNameAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const session = await auth();
  if (!session?.user?.brandId || session.user.userType !== "BRAND") {
    return { error: "Sign in as a brand to continue." };
  }

  const parsed = updateCompanyNameSchema.safeParse({
    companyName: formData.get("companyName"),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const result = await updateBrandCompanyName(
    session.user.brandId,
    parsed.data.companyName,
  );
  if (!result.ok) {
    return { error: result.error };
  }

  return { success: "Company name updated." };
}
