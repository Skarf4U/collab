import { expect, test, type Page } from "@playwright/test";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "password123";
const BRAND_SLUG = "example-studio";

async function signInAsAdmin(page: Page) {
  await page.goto("/brand/signin");
  await expect(page.getByRole("heading", { name: "Brand signin" })).toBeVisible();
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Signin" }).click();
  await expect(page).toHaveURL(/\/admin\/proposals/);
}

test.describe("launch smoke", () => {
  test("redirects protected admin routes to brand signin", async ({ page }) => {
    await page.goto("/admin/proposals");
    await expect(page).toHaveURL(/\/brand\/signin/);
    await expect(page.getByRole("heading", { name: "Brand signin" })).toBeVisible();
  });

  test("shows a generic error for invalid brand signin", async ({ page }) => {
    await page.goto("/brand/signin");
    await page.getByLabel("Email").fill("wrong@example.com");
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Signin" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
  });

  test("signs in seeded brand admin", async ({ page }) => {
    await signInAsAdmin(page);
    await expect(page.getByRole("heading", { name: "Proposals" })).toBeVisible();
  });

  test("loads public creator intake for the seeded brand", async ({ page }) => {
    await page.goto(`/apply/${BRAND_SLUG}`);
    await expect(page.getByRole("heading", { name: "Summer Creator Collabs" })).toBeVisible();
    await expect(page.getByTestId("intake-handle-step")).toBeVisible();
  });

  test("loads pricing with launch plan copy and signed-out plan CTAs", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.getByText("14-day free trial")).toBeVisible();
    await expect(page.getByText("Web intake + Instagram DMs").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Start 14-day trial" }).first()).toHaveAttribute(
      "href",
      "/brand/signup?plan=pro",
    );
  });
});
