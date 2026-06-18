import { auth, unstable_update } from "@/auth";
import { jsonError, jsonOk, zodErrorResponse } from "@/lib/api";
import { acceptInvitationForUser } from "@/lib/services/teamService";
import { acceptInvitationSchema } from "@/lib/validation/teamSchemas";

export async function POST(request: Request) {
  const session = await auth();
  if (
    !session?.user?.id ||
    !session.user.email ||
    session.user.userType !== "BRAND"
  ) {
    return jsonError("Sign in with the invited brand email to accept.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = acceptInvitationSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const result = await acceptInvitationForUser({
    token: parsed.data.token,
    userId: session.user.id,
    email: session.user.email,
  });

  if (!result.ok) {
    const messageByReason: Record<typeof result.reason, string> = {
      NOT_FOUND: "Invitation not found.",
      EXPIRED: "This invitation has expired.",
      EMAIL_MISMATCH: "Sign in with the email address this invite was sent to.",
      WRONG_ACCOUNT_TYPE: "This invite can only be accepted by a brand account.",
      DIFFERENT_BRAND:
        "This account already belongs to a different brand workspace.",
    };
    return jsonError(messageByReason[result.reason], 400, {
      code: result.reason,
    });
  }

  await unstable_update({ user: { brandId: result.brandId } });

  return jsonOk({ ok: true, brandId: result.brandId });
}
