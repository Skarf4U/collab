import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { signinPath } from "@/lib/auth/dashboardPath";
import { AdminNav } from "@/components/admin/AdminNav";
import { billingEnforcementEnabled } from "@/lib/billing/entitlements";
import { getBrandBillingAccess } from "@/lib/billing/getBrandBilling";

const BILLING_PATH = "/admin/settings/billing";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user || session.user.userType !== "BRAND") {
    redirect(signinPath("BRAND"));
  }
  if (!session.user.brandId) {
    redirect("/brand/onboarding");
  }

  // Subscription gate (defense in depth alongside per-route asserts). The
  // billing page itself is always reachable so the brand can resolve billing.
  if (billingEnforcementEnabled()) {
    const pathname = (await headers()).get("x-pathname") ?? "";
    if (!pathname.startsWith(BILLING_PATH)) {
      const access = await getBrandBillingAccess(session.user.brandId);
      if (!access.ok) {
        redirect(`${BILLING_PATH}?required=1`);
      }
    }
  }

  return <AdminNav>{children}</AdminNav>;
}
