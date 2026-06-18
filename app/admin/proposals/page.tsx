import { redirect } from "next/navigation";
import { BrandMemberStatus, BrandRole } from "@prisma/client";
import { auth } from "@/auth";
import { signinPath } from "@/lib/auth/dashboardPath";
import { getBrandBilling } from "@/lib/billing/getBrandBilling";
import { prisma } from "@/lib/prisma";
import { listCampaigns } from "@/lib/services/adminCampaignService";
import { listTeam } from "@/lib/services/teamService";
import { ProposalsDashboard } from "@/components/admin/ProposalsDashboard";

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

export default async function ProposalsPage() {
  const session = await auth();
  if (!session?.user?.id || !session.user.brandId) redirect(signinPath("BRAND"));

  const currentMember = await getCurrentMember(
    session.user.brandId,
    session.user.id,
  );
  if (!currentMember) redirect(signinPath("BRAND"));

  const [campaigns, billing, team] = await Promise.all([
    listCampaigns(session.user.brandId),
    getBrandBilling(session.user.brandId),
    listTeam(session.user.brandId, { includeInvites: false }),
  ]);

  return (
    <ProposalsDashboard
      campaigns={campaigns}
      currentMember={currentMember}
      entitlements={billing.entitlements}
      teamMembers={team.members}
    />
  );
}
