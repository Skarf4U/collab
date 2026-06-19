import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { dashboardPath } from "@/lib/auth/dashboardPath";

export default async function CreatorSigninPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user?.userType === "CREATOR") {
    redirect(dashboardPath("CREATOR"));
  }

  const params = await searchParams;

  return (
    <AuthScreen mode="signin" intent="creator" error={params.error} />
  );
}
