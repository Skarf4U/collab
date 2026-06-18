export type MatchTier = "GREEN" | "YELLOW" | "ARCHIVED";
export type WorkflowStatus = "NEW" | "CONTACTED" | "APPROVED" | "REJECTED";
export type ProposalSource = "WEB" | "INSTAGRAM_DM";

export type ProposalEventView = {
  id: string;
  type: string;
  metadata: unknown;
  actorMember: TeamMemberSummary | null;
  createdAt: string;
};

export type BrandRole = "OWNER" | "MEMBER" | "VIEWER";
export type BrandMemberStatus = "ACTIVE" | "REMOVED";

export type TeamMemberSummary = {
  id: string;
  name: string | null;
  email: string;
  role: BrandRole;
  status: BrandMemberStatus;
};

export type ProposalNoteView = {
  id: string;
  body: string;
  author: TeamMemberSummary;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminProposal = {
  id: string;
  campaign: { id: string; name: string };
  source: ProposalSource;
  instagramScopedUserId: string | null;
  creatorHandle: string;
  creatorName: string | null;
  creatorEmail: string | null;
  followerCount: number;
  engagementRate: number;
  reelsCount: number;
  storiesCount: number;
  adUsageDays: number;
  calculatedPayoutCents: number;
  matchTier: MatchTier;
  workflowStatus: WorkflowStatus;
  contactedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  adminNotes: string | null;
  assignedToMember: TeamMemberSummary | null;
  assignedAt: string | null;
  notes?: ProposalNoteView[];
  createdAt: string;
  updatedAt: string;
  events?: ProposalEventView[];
};

export type AdminCampaign = {
  id: string;
  brandId: string;
  name: string;
  slug: string;
  isActive: boolean;
  minFollowers: number;
  minEngagementRate: number;
  baseRatePer10kCents: number;
  ratePerReelCents: number;
  ratePerStoryCents: number;
  adUsage30DayMultiplier: number;
  adUsage90DayMultiplier: number;
  createdAt: string;
  updatedAt: string;
};
