-- CreateEnum
CREATE TYPE "BrandRole" AS ENUM ('OWNER', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "BrandMemberStatus" AS ENUM ('ACTIVE', 'REMOVED');

-- CreateEnum
CREATE TYPE "BrandInvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "BrandActivityEventType" AS ENUM ('MEMBER_INVITED', 'INVITATION_REVOKED', 'MEMBER_JOINED', 'MEMBER_REMOVED', 'ROLE_CHANGED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('INVITE_SENT', 'PROPOSAL_ASSIGNED', 'PROPOSAL_NOTE_ADDED', 'BULK_ACTION_COMPLETED');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('UNREAD', 'READ');

-- AlterEnum
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'ASSIGNED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'UNASSIGNED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'NOTE_ADDED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'NOTE_DELETED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'BULK_APPROVED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'BULK_REJECTED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'BULK_EXPORTED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'MEMBER_INVITED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'MEMBER_REMOVED';
ALTER TYPE "ProposalEventType" ADD VALUE IF NOT EXISTS 'ROLE_CHANGED';

-- CreateTable
CREATE TABLE "BrandMember" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "BrandRole" NOT NULL DEFAULT 'MEMBER',
    "status" "BrandMemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),
    "removedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrandMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrandInvitation" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "normalizedEmail" TEXT NOT NULL,
    "role" "BrandRole" NOT NULL DEFAULT 'MEMBER',
    "status" "BrandInvitationStatus" NOT NULL DEFAULT 'PENDING',
    "tokenHash" TEXT NOT NULL,
    "invitedById" TEXT NOT NULL,
    "acceptedById" TEXT,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrandInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrandActivityEvent" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "actorMemberId" TEXT,
    "type" "BrandActivityEventType" NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandActivityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProposalNote" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrandNotification" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'UNREAD',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "BrandNotification_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Proposal" ADD COLUMN     "assignedToMemberId" TEXT,
ADD COLUMN     "assignedByMemberId" TEXT,
ADD COLUMN     "assignedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ProposalEvent" ADD COLUMN     "actorMemberId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "BrandMember_brandId_userId_key" ON "BrandMember"("brandId", "userId");

-- CreateIndex
CREATE INDEX "BrandMember_brandId_role_status_idx" ON "BrandMember"("brandId", "role", "status");

-- CreateIndex
CREATE INDEX "BrandMember_userId_status_idx" ON "BrandMember"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "BrandInvitation_tokenHash_key" ON "BrandInvitation"("tokenHash");

-- CreateIndex
CREATE INDEX "BrandInvitation_brandId_status_idx" ON "BrandInvitation"("brandId", "status");

-- CreateIndex
CREATE INDEX "BrandInvitation_normalizedEmail_status_idx" ON "BrandInvitation"("normalizedEmail", "status");

-- CreateIndex
CREATE INDEX "BrandActivityEvent_brandId_createdAt_idx" ON "BrandActivityEvent"("brandId", "createdAt");

-- CreateIndex
CREATE INDEX "BrandActivityEvent_actorMemberId_createdAt_idx" ON "BrandActivityEvent"("actorMemberId", "createdAt");

-- CreateIndex
CREATE INDEX "ProposalNote_proposalId_createdAt_idx" ON "ProposalNote"("proposalId", "createdAt");

-- CreateIndex
CREATE INDEX "ProposalNote_authorId_createdAt_idx" ON "ProposalNote"("authorId", "createdAt");

-- CreateIndex
CREATE INDEX "ProposalEvent_proposalId_createdAt_idx" ON "ProposalEvent"("proposalId", "createdAt");

-- CreateIndex
CREATE INDEX "ProposalEvent_actorMemberId_createdAt_idx" ON "ProposalEvent"("actorMemberId", "createdAt");

-- CreateIndex
CREATE INDEX "BrandNotification_recipientId_status_createdAt_idx" ON "BrandNotification"("recipientId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "BrandNotification_brandId_createdAt_idx" ON "BrandNotification"("brandId", "createdAt");

-- AddForeignKey
ALTER TABLE "BrandMember" ADD CONSTRAINT "BrandMember_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandMember" ADD CONSTRAINT "BrandMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandMember" ADD CONSTRAINT "BrandMember_removedById_fkey" FOREIGN KEY ("removedById") REFERENCES "BrandMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandInvitation" ADD CONSTRAINT "BrandInvitation_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandInvitation" ADD CONSTRAINT "BrandInvitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "BrandMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandInvitation" ADD CONSTRAINT "BrandInvitation_acceptedById_fkey" FOREIGN KEY ("acceptedById") REFERENCES "BrandMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandActivityEvent" ADD CONSTRAINT "BrandActivityEvent_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandActivityEvent" ADD CONSTRAINT "BrandActivityEvent_actorMemberId_fkey" FOREIGN KEY ("actorMemberId") REFERENCES "BrandMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proposal" ADD CONSTRAINT "Proposal_assignedToMemberId_fkey" FOREIGN KEY ("assignedToMemberId") REFERENCES "BrandMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proposal" ADD CONSTRAINT "Proposal_assignedByMemberId_fkey" FOREIGN KEY ("assignedByMemberId") REFERENCES "BrandMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalNote" ADD CONSTRAINT "ProposalNote_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalNote" ADD CONSTRAINT "ProposalNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "BrandMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalEvent" ADD CONSTRAINT "ProposalEvent_actorMemberId_fkey" FOREIGN KEY ("actorMemberId") REFERENCES "BrandMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandNotification" ADD CONSTRAINT "BrandNotification_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandNotification" ADD CONSTRAINT "BrandNotification_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "BrandMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill existing brand users as Owners. IDs are deterministic so the insert
-- can be safely compared across environments before enforcement is enabled.
INSERT INTO "BrandMember" ("id", "brandId", "userId", "role", "status", "joinedAt", "createdAt", "updatedAt")
SELECT
  'member_' || md5("brandId" || ':' || "id"),
  "brandId",
  "id",
  'OWNER',
  'ACTIVE',
  COALESCE("createdAt", CURRENT_TIMESTAMP),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "User"
WHERE "userType" = 'BRAND'
  AND "brandId" IS NOT NULL
ON CONFLICT ("brandId", "userId") DO NOTHING;

-- Preserve legacy single-field admin notes as shared notes authored by the
-- first active Owner for the proposal's brand. The old column remains.
INSERT INTO "ProposalNote" ("id", "proposalId", "authorId", "body", "createdAt", "updatedAt")
SELECT
  'note_' || md5(p."id" || ':legacy-admin-note'),
  p."id",
  owner."id",
  p."adminNotes",
  p."updatedAt",
  CURRENT_TIMESTAMP
FROM "Proposal" p
JOIN "Campaign" c ON c."id" = p."campaignId"
JOIN LATERAL (
  SELECT bm."id"
  FROM "BrandMember" bm
  WHERE bm."brandId" = c."brandId"
    AND bm."role" = 'OWNER'
    AND bm."status" = 'ACTIVE'
  ORDER BY bm."createdAt" ASC
  LIMIT 1
) owner ON true
WHERE p."adminNotes" IS NOT NULL
  AND btrim(p."adminNotes") <> '';
