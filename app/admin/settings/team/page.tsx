import { redirect } from "next/navigation";
import { BrandMemberStatus, BrandRole } from "@prisma/client";

import { auth } from "@/auth";
import { TeamSettingsClient } from "@/components/admin/team/TeamSettingsClient";
import { getBrandBilling } from "@/lib/billing/getBrandBilling";
import { signinPath } from "@/lib/auth/dashboardPath";
import { prisma } from "@/lib/prisma";
import { getTeamSeatUsage, listTeam } from "@/lib/services/teamService";

async function getCurrentMember(brandId: string, userId: string) {
  const existing = await prisma.brandMember.findUnique({
    where: { brandId_userId: { brandId, userId } },
    select: { id: true, role: true, status: true },
  });

  if (existing) {
    if (existing.status !== BrandMemberStatus.ACTIVE) return null;
    return { id: existing.id, role: existing.role };
  }

  return prisma.brandMember.create({
    data: { brandId, userId, role: BrandRole.OWNER },
    select: { id: true, role: true },
  });
}

export default async function TeamSettingsPage() {
  const session = await auth();
  if (!session?.user?.id || !session.user.brandId) {
    redirect(signinPath("BRAND"));
  }

  const currentMember = await getCurrentMember(
    session.user.brandId,
    session.user.id,
  );
  if (!currentMember) redirect(signinPath("BRAND"));

  const includeInvites = currentMember.role === BrandRole.OWNER;
  const [billing, team, usage] = await Promise.all([
    getBrandBilling(session.user.brandId),
    listTeam(session.user.brandId, { includeInvites }),
    getTeamSeatUsage(session.user.brandId),
  ]);

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Team
        </h1>
        <p className="text-sm text-muted-foreground">
          Invite teammates, assign roles, and manage shared access.
        </p>
      </div>

      <TeamSettingsClient
        initialMembers={team.members}
        initialInvitations={team.invitations}
        currentMember={currentMember}
        entitlements={billing.entitlements}
        usage={usage}
      />
    </div>
  );
}
