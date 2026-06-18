import { expect, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "password123";
const runtimeImport = new Function("specifier", "return import(specifier)") as (
  specifier: string,
) => Promise<Record<string, unknown>>;

async function db(): Promise<any> {
  const { prisma } = await runtimeImport("../../../lib/prisma");
  return prisma;
}

async function signInAsAdmin(page: any) {
  await page.goto("/brand/signin");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Signin" }).click();
  await expect(page).toHaveURL(/\/admin\/proposals/);
}

async function clearSeedBrandBilling() {
  const prisma = await db();
  const brand = await prisma.brand.findUnique({ where: { slug: "example-studio" } });
  if (!brand) throw new Error("Seed brand missing.");
  await prisma.brandUsagePeriod.deleteMany({ where: { brandId: brand.id } });
  await prisma.brandSubscription.deleteMany({ where: { brandId: brand.id } });
  await prisma.brand.update({
    where: { id: brand.id },
    data: { stripeCustomerId: null },
  });
}

test.describe("billing surfaces", () => {
  test("shows billing plan choices for a signed-in brand without a subscription", async ({
    page,
  }) => {
    await clearSeedBrandBilling();
    await signInAsAdmin(page);

    await page.goto("/admin/settings/billing");
    await expect(page.getByRole("heading", { name: "Billing" })).toBeVisible();
    await expect(page.getByText("Manage your subscription, plan, and proposal usage.")).toBeVisible();
    await expect(page.getByText("Pro").first()).toBeVisible();
    await expect(page.getByText("Team").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Start 14-day trial" }).first()).toBeVisible();
  });

  test("prompts for a subscription when billing is required", async ({ page }) => {
    await clearSeedBrandBilling();
    await signInAsAdmin(page);

    await page.goto("/admin/settings/billing?required=1");
    await expect(page.getByText("A subscription is required to access your dashboard.")).toBeVisible();
  });
});
