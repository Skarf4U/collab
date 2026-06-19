import { auth } from "@/auth";
import { jsonError } from "@/lib/api";
import { appBaseUrl } from "@/lib/instagram/config";
import {
  buildCreatorAuthorizeUrl,
  exchangeCreatorCodeForProfile,
} from "@/lib/instagram/creatorOAuth";
import { linkInstagramToCreatorUser } from "@/lib/services/creatorAuthService";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const settingsUrl = `${appBaseUrl()}/creator/settings`;
  const signinUrl = `${appBaseUrl()}/creator/signin`;

  if (error) {
    return Response.redirect(
      `${settingsUrl}?error=${encodeURIComponent(error)}`,
      302,
    );
  }

  const session = await auth();
  if (!session?.user?.id || session.user.userType !== "CREATOR") {
    return Response.redirect(
      `${signinUrl}?error=${encodeURIComponent("Sign in with Google to connect Instagram.")}`,
      302,
    );
  }

  if (!code) {
    try {
      const authorizeUrl = buildCreatorAuthorizeUrl("creator-settings");
      return Response.redirect(authorizeUrl, 302);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Instagram is not configured.";
      return jsonError(message, 500);
    }
  }

  try {
    const profile = await exchangeCreatorCodeForProfile(code);
    await linkInstagramToCreatorUser(session.user.id, {
      igUserId: profile.igUserId,
      username: profile.username,
    });

    return Response.redirect(`${settingsUrl}?connected=instagram`, 302);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Instagram connection failed.";
    return Response.redirect(
      `${settingsUrl}?error=${encodeURIComponent(message)}`,
      302,
    );
  }
}
