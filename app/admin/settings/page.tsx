import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { AccountSettingsSection } from "@/components/admin/settings/AccountSettingsSection";
import { BrandSettingsSection } from "@/components/admin/settings/BrandSettingsSection";
import { IntegrationsSettingsSection } from "@/components/admin/settings/IntegrationsSettingsSection";
import { appBaseUrl } from "@/lib/billing/stripe";
import { signinPath } from "@/lib/auth/dashboardPath";
import { prisma } from "@/lib/prisma";
import { getBrandSettings } from "@/lib/services/brandSettingsService";
import { getStatus } from "@/lib/services/instagramConnectionService";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.brandId) redirect(signinPath("BRAND"));

  const { connected, error } = await searchParams;

  const [user, brand, igStatus] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, email: true, passwordHash: true },
    }),
    getBrandSettings(session.user.brandId),
    getStatus(session.user.brandId),
  ]);

  if (!brand) redirect(signinPath("BRAND"));

  const notice = error
    ? { type: "error" as const, message: error }
    : connected
      ? { type: "connected" as const, message: "Instagram connected." }
      : null;

  const intakeUrl = `${appBaseUrl()}/apply/${brand.slug}`;

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your account, brand, and integrations.
        </p>
      </div>

      <div className="space-y-8">
        <AccountSettingsSection
          name={user?.name ?? session.user.name ?? null}
          email={user?.email ?? session.user.email ?? null}
          image={session.user.image ?? null}
          hasPassword={Boolean(user?.passwordHash)}
        />
        <BrandSettingsSection brand={brand} intakeUrl={intakeUrl} />
        <IntegrationsSettingsSection
          initialStatus={igStatus}
          notice={notice}
        />
      </div>
    </div>
  );
}
