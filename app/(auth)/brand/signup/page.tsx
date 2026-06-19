import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { dashboardPath } from "@/lib/auth/dashboardPath";

export default async function BrandSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const session = await auth();
  if (session?.user?.userType === "BRAND") {
    redirect(dashboardPath("BRAND"));
  }

  const { plan } = await searchParams;
  const planParam = plan === "pro" || plan === "team" ? plan : undefined;

  return <AuthScreen mode="signup" intent="brand" plan={planParam} />;
}
