import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

type UsageDays = 0 | 30 | 90;
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "password123";
const runtimeImport = new Function("specifier", "return import(specifier)") as (
  specifier: string,
) => Promise<Record<string, unknown>>;

function uniqueE2eId(testInfo: { workerIndex: number }, label: string): string {
  return `e2e-${label}-${testInfo.workerIndex}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

async function db(): Promise<any> {
  const { prisma } = await runtimeImport("../../../lib/prisma");
  return prisma;
}

async function signInAsAdmin(page: Page) {
  await page.goto("/brand/signin");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Signin" }).click();
  await expect(page).toHaveURL(/\/admin\/proposals/);
}

async function seedBrand(): Promise<any> {
  const prisma = await db();
  const brand = await prisma.brand.findUnique({
    where: { slug: "example-studio" },
    include: { campaigns: { orderBy: { updatedAt: "desc" } } },
  });
  const activeCampaign = brand?.campaigns.find((campaign: any) => campaign.isActive);
  if (!brand || !activeCampaign) throw new Error("Seed brand or active campaign missing.");
  return { brand, activeCampaign };
}

async function getProposalByHandle(handle: string): Promise<any> {
  const prisma = await db();
  const proposal = await prisma.proposal.findFirst({
    where: { creatorHandle: handle },
    include: { campaign: true, events: true },
  });
  if (!proposal) throw new Error(`Expected proposal for ${handle}.`);
  return proposal;
}

async function deleteCreatorData(handle: string) {
  const prisma = await db();
  await prisma.proposalEvent.deleteMany({
    where: { proposal: { creatorHandle: handle } },
  });
  await prisma.instagramConversation.deleteMany({
    where: { proposal: { creatorHandle: handle } },
  });
  await prisma.proposal.deleteMany({ where: { creatorHandle: handle } });
  await prisma.proposalDraft.deleteMany({ where: { creatorHandle: handle } });
}

async function createProposalFixture(input: {
  handle: string;
  email?: string | null;
  workflowStatus?: "NEW" | "CONTACTED" | "APPROVED" | "REJECTED";
  source?: "WEB" | "INSTAGRAM_DM";
  instagramScopedUserId?: string | null;
  scope?: { reelsCount: number; storiesCount: number; adUsageDays: UsageDays };
}): Promise<any> {
  const prisma = await db();
  const { activeCampaign } = await seedBrand();
  const scope = input.scope ?? { reelsCount: 1, storiesCount: 1, adUsageDays: 0 };
  return prisma.proposal.create({
    data: {
      campaignId: activeCampaign.id,
      creatorHandle: input.handle,
      creatorName: "E2E Creator",
      creatorEmail: input.email === undefined ? `${input.handle}@example.com` : input.email,
      followerCount: 85_000,
      engagementRate: 4.2,
      enrichmentProvider: "mock",
      reelsCount: scope.reelsCount,
      storiesCount: scope.storiesCount,
      adUsageDays: scope.adUsageDays,
      calculatedPayoutCents: 1_000_00,
      matchTier: "GREEN",
      workflowStatus: input.workflowStatus ?? "NEW",
      source: input.source ?? "WEB",
      instagramScopedUserId: input.instagramScopedUserId ?? null,
      events: { create: { type: "CREATED" } },
    },
  });
}

async function seedInstagramConversation(input: {
  proposalId: string;
  instagramScopedUserId: string;
}) {
  const prisma = await db();
  const { brand, activeCampaign } = await seedBrand();
  return prisma.instagramConversation.create({
    data: {
      brandId: brand.id,
      campaignId: activeCampaign.id,
      instagramScopedUserId: input.instagramScopedUserId,
      state: "COMPLETED",
      lastInboundAt: new Date(),
      proposalId: input.proposalId,
    },
  });
}

async function openProposal(page: Page, handle: string) {
  await page.goto("/admin/proposals");
  await page.getByPlaceholder("Handle, name, or email").fill(handle);
  await expect(page.getByTestId(`proposal-row-${handle}`)).toBeVisible();
  await page.getByTestId(`proposal-row-${handle}`).click();
  await expect(page.getByTestId("proposal-drawer")).toBeVisible();
}

test.describe("admin proposals", () => {
  test("shows a newly submitted proposal in search results", async ({ page }, testInfo) => {
    const handle = uniqueE2eId(testInfo, "proposal-appears");
    await createProposalFixture({ handle });
    await signInAsAdmin(page);

    await page.goto("/admin/proposals");
    await page.getByPlaceholder("Handle, name, or email").fill(handle);

    await expect(page.getByTestId(`proposal-row-${handle}`)).toBeVisible();
    await expect(page.getByText(`@${handle}`)).toBeVisible();
  });

  test("persists approve, contacted, reject, and manual status actions", async ({
    page,
  }, testInfo) => {
    await signInAsAdmin(page);

    const approveHandle = uniqueE2eId(testInfo, "approve");
    await createProposalFixture({ handle: approveHandle });
    await openProposal(page, approveHandle);
    await page.getByRole("button", { name: "Approve" }).click();
    await expect.poll(async () => (await getProposalByHandle(approveHandle)).workflowStatus).toBe(
      "APPROVED",
    );
    await page.getByRole("button", { name: "Close" }).click();

    const contactedHandle = uniqueE2eId(testInfo, "contacted");
    await createProposalFixture({ handle: contactedHandle });
    await openProposal(page, contactedHandle);
    await page.getByRole("button", { name: "Mark contacted" }).click();
    await expect
      .poll(async () => (await getProposalByHandle(contactedHandle)).workflowStatus)
      .toBe("CONTACTED");
    await page.getByRole("button", { name: "Close" }).click();

    const rejectHandle = uniqueE2eId(testInfo, "reject");
    await createProposalFixture({ handle: rejectHandle });
    await openProposal(page, rejectHandle);
    await page.getByRole("button", { name: "Reject" }).click();
    await expect.poll(async () => (await getProposalByHandle(rejectHandle)).workflowStatus).toBe(
      "REJECTED",
    );
    await page.getByRole("button", { name: "Close" }).click();

    const manualHandle = uniqueE2eId(testInfo, "manual");
    await createProposalFixture({ handle: manualHandle });
    await openProposal(page, manualHandle);
    await page.getByLabel("Change status manually").click();
    await page.getByRole("option", { name: "Contacted" }).click();
    await expect.poll(async () => (await getProposalByHandle(manualHandle)).workflowStatus).toBe(
      "CONTACTED",
    );
  });

  test("exports filtered proposals as CSV", async ({ page }, testInfo) => {
    const handle = uniqueE2eId(testInfo, "csv");
    await createProposalFixture({ handle });
    await signInAsAdmin(page);

    await page.goto("/admin/proposals");
    await page.getByPlaceholder("Handle, name, or email").fill(handle);
    await expect(page.getByTestId(`proposal-row-${handle}`)).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(download.suggestedFilename()).toMatch(/^proposals-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(path).toBeTruthy();

    const csv = await readFile(path!, "utf8");
    expect(csv).toContain(handle);
    expect(csv).toContain("workflowStatus");
    expect(csv).toContain("calculatedPayoutCents");
  });

  test("creates an email intent for web proposals", async ({ page }, testInfo) => {
    const handle = uniqueE2eId(testInfo, "email");
    await deleteCreatorData(handle);
    const proposal = await createProposalFixture({ handle });
    await signInAsAdmin(page);

    const response = await page.request.post(`/api/admin/proposals/${proposal.id}/email`);
    expect(response.ok()).toBe(true);
    const data = (await response.json()) as { mailto: string; creatorEmail: string };
    expect(data.creatorEmail).toBe(`${handle}@example.com`);
    expect(data.mailto).toContain("mailto:");

    const updated = await getProposalByHandle(handle);
    expect(
      updated.events.some((event: { type: string }) => event.type === "EMAIL_OPENED"),
    ).toBe(true);
  });

  test("shows dashboard DM reply controls for Instagram proposals", async ({
    page,
  }, testInfo) => {
    const handle = uniqueE2eId(testInfo, "dm");
    const instagramScopedUserId = `igsid_${handle}`;
    const proposal = await createProposalFixture({
      handle,
      email: null,
      source: "INSTAGRAM_DM",
      instagramScopedUserId,
    });
    await seedInstagramConversation({
      proposalId: proposal.id,
      instagramScopedUserId,
    });
    await signInAsAdmin(page);

    await openProposal(page, handle);
    await expect(page.getByText("Via Instagram DM")).toBeVisible();
    await expect(page.getByText("Message on Instagram")).toBeVisible();
    await expect(page.getByPlaceholder("Reply to the creator in their Instagram DMs…")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send DM" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Email creator" })).toHaveCount(0);
  });
});
