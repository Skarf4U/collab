import { prisma } from "@/lib/prisma";
import { linkCreatorProposals } from "@/lib/services/linkCreatorProposals";

function normalizeHandle(handle: string): string {
  return handle.replace(/^@/, "").trim().toLowerCase();
}

export type CreatorInstagramProfile = {
  igUserId: string;
  username: string | null;
};

export async function linkInstagramToCreatorUser(
  userId: string,
  profile: CreatorInstagramProfile,
): Promise<void> {
  const handle = profile.username ? normalizeHandle(profile.username) : null;

  await prisma.creatorProfile.upsert({
    where: { userId },
    create: {
      userId,
      instagramScopedUserId: profile.igUserId,
      instagramHandle: handle,
    },
    update: {
      instagramScopedUserId: profile.igUserId,
      instagramHandle: handle,
    },
  });

  await linkCreatorProposals({
    userId,
    instagramScopedUserId: profile.igUserId,
    instagramHandle: handle ?? undefined,
  });
}
