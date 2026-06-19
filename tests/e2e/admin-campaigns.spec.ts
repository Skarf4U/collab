import { expect, test } from "@playwright/test";
import { signInAsAdmin } from "../helpers/e2eSignIn";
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

async function deleteCampaignBySlug(slug: string) {
  const prisma = await db();
  const campaign = await prisma.campaign.findFirst({ where: { slug } });
  if (!campaign) return;
  await prisma.proposalEvent.deleteMany({
    where: { proposal: { campaignId: campaign.id } },
  });
  await prisma.instagramConversation.deleteMany({ where: { campaignId: campaign.id } });
  await prisma.proposal.deleteMany({ where: { campaignId: campaign.id } });
  await prisma.proposalDraft.deleteMany({ where: { campaignId: campaign.id } });
  await prisma.campaign.delete({ where: { id: campaign.id } });
}

test.describe("admin campaigns", () => {
  test("creates, edits, and activates a campaign", async ({
    page,
    request,
  }, testInfo) => {
    const base = uniqueE2eId(testInfo, "campaign");
    const slug = `${base}-draft`;
    const editedSlug = `${base}-edited`;
    await deleteCampaignBySlug(slug);
    await deleteCampaignBySlug(editedSlug);

    await signInAsAdmin(request);
    await page.goto("/admin/campaigns");
    await expect(page.getByRole("heading", { name: "Campaigns" })).toBeVisible();

    await page.getByRole("button", { name: "New campaign" }).click();
    await expect(page.getByTestId("campaign-settings-form")).toBeVisible();
    await page.getByTestId("campaign-name-input").fill("E2E Draft Campaign");
    await page.getByTestId("campaign-slug-input").fill(slug);
    await page.getByTestId("campaign-min-followers-input").fill("15000");
    await page.getByTestId("campaign-min-engagement-input").fill("2.5");
    await page.getByRole("button", { name: "Create campaign" }).click();

    await expect(page.getByTestId(`campaign-card-${slug}`)).toBeVisible();
    await expect(page.getByTestId(`campaign-card-${slug}`)).toContainText(
      "/apply/" + slug,
    );

    await page.getByTestId(`campaign-card-${slug}`).getByRole("button", { name: "Edit" }).click();
    await page.getByTestId("campaign-name-input").fill("E2E Edited Campaign");
    await page.getByTestId("campaign-slug-input").fill(editedSlug);
    await page.getByTestId("campaign-reel-rate-input").fill("300");
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page.getByTestId(`campaign-card-${editedSlug}`)).toBeVisible();
    await expect(page.getByTestId(`campaign-card-${editedSlug}`)).toContainText(
      "E2E Edited Campaign",
    );
    await expect(page.getByTestId(`campaign-card-${editedSlug}`)).toContainText("$300");

    await page
      .getByTestId(`campaign-card-${editedSlug}`)
      .getByRole("button", { name: "Activate" })
      .click();
    await expect(page.getByTestId(`campaign-card-${editedSlug}`)).toContainText("Active");
    await expect(page.getByTestId("campaign-card-summer-creator-collabs")).not.toContainText(
      "Active",
    );
  });
});
