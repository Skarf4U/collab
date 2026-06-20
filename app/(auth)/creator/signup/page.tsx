import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { dashboardPath } from "@/lib/auth/dashboardPath";

export default async function CreatorSignupPage() {
  const session = await auth();
  if (session?.user?.userType === "CREATOR") {
    redirect(dashboardPath("CREATOR"));
  }

  return <AuthScreen mode="signup" intent="creator" />;
}
