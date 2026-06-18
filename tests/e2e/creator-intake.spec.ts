import { expect, test } from "@playwright/test";

const BRAND_SLUG = "example-studio";
const runtimeImport = new Function("specifier", "return import(specifier)") as (
  specifier: string,
) => Promise<Record<string, unknown>>;

async function db(): Promise<any> {
  const { prisma } = await runtimeImport("../../../lib/prisma");
  return prisma;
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

async function waitForProposalByHandle(handle: string) {
  const prisma = await db();
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const proposal = await prisma.proposal.findFirst({
      where: { creatorHandle: handle },
      include: { campaign: true, events: true },
    });
    if (proposal) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for proposal ${handle}.`);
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

test.describe("creator intake", () => {
  test("submits an eligible proposal with final payout matching the estimate", async ({
    page,
  }) => {
    const handle = "e2egreen";
    await deleteCreatorData(handle);

    await page.goto(`/apply/${BRAND_SLUG}`);
    await page.getByTestId("creator-handle-input").fill(handle);
    await page.getByTestId("creator-name-input").fill("E2E Green");
    await page.getByTestId("creator-email-input").fill("e2egreen@example.com");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByText("Checking your profile")).toBeVisible();
    await expect(page.getByTestId("intake-scope-step")).toBeVisible();

    await page.getByTestId("reels-slider-2").click();
    await page.getByTestId("stories-slider-1").click();
    await page.getByTestId("usage-rights-30").click();

    const estimateTotal = page.getByTestId("estimated-payout-total");
    const estimateBreakdown = page.getByTestId("estimated-payout-breakdown");
    await expect(estimateTotal).toContainText("$");
    await expect(estimateBreakdown).toContainText("=");

    const totalBeforeSubmit = await estimateTotal.textContent();
    const breakdownBeforeSubmit = await estimateBreakdown.textContent();

    await page.getByRole("button", { name: "Submit proposal" }).click();
    await expect(page.getByTestId("intake-done-step")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Proposal submitted" })).toBeVisible();
    await expect(page.getByTestId("final-payout-total")).toHaveText(
      totalBeforeSubmit?.trim() ?? "",
    );
    await expect(page.getByTestId("final-payout-breakdown")).toHaveText(
      breakdownBeforeSubmit?.trim() ?? "",
    );

    await waitForProposalByHandle(handle);
    const proposal = await getProposalByHandle(handle);
    expect(proposal.matchTier).toBe("GREEN");
    expect(proposal.reelsCount).toBe(2);
    expect(proposal.storiesCount).toBe(1);
    expect(proposal.adUsageDays).toBe(30);
  });

  test("allows an archived creator to submit details anyway", async ({ page }) => {
    const handle = "launcharchive";
    await deleteCreatorData(handle);

    await page.goto(`/apply/${BRAND_SLUG}`);
    await page.getByTestId("creator-handle-input").fill(handle);
    await page.getByTestId("creator-name-input").fill("E2E Archived");
    await page.getByTestId("creator-email-input").fill("e2earchived@example.com");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByTestId("intake-ineligible-step")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Not a fit right now" })).toBeVisible();
    await expect(page.getByText("Engagement is estimated for this preview.")).toBeVisible();

    await page.getByRole("button", { name: "Submit my details anyway" }).click();
    await expect(page.getByTestId("intake-scope-step")).toBeVisible();
    await page.getByTestId("reels-slider-1").click();
    await page.getByRole("button", { name: "Submit proposal" }).click();

    await expect(page.getByTestId("intake-done-step")).toBeVisible();
    await expect(page.getByText("Your details are on file with the brand.")).toBeVisible();

    await waitForProposalByHandle(handle);
    const proposal = await getProposalByHandle(handle);
    expect(proposal.matchTier).toBe("ARCHIVED");
  });
});
