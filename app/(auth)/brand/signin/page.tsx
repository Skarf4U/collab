import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { dashboardPath } from "@/lib/auth/dashboardPath";

export default async function BrandSigninPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user?.userType === "BRAND") {
    redirect(dashboardPath("BRAND"));
  }

  const params = await searchParams;

  return (
    <AuthScreen mode="signin" intent="brand" error={params.error} />
  );
}
