import { expect, test } from "@playwright/test";
import { signInAsAdmin } from "../helpers/e2eSignIn";

const BRAND_SLUG = "example-studio";

test.describe("launch smoke", () => {
  test("redirects protected admin routes to brand signin", async ({ page }) => {
    await page.goto("/admin/proposals");
    await expect(page).toHaveURL(/\/brand\/signin/);
    await expect(
      page.getByRole("heading", { name: "Welcome to Collab" }),
    ).toBeVisible();
  });

  test("shows Google-only signin on brand signin page", async ({ page }) => {
    await page.goto("/brand/signin");
    await expect(
      page.getByRole("button", { name: "Sign in with Google" }),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveCount(0);
    await expect(page.getByLabel("Password")).toHaveCount(0);
  });

  test("signs in seeded brand admin", async ({ page, request }) => {
    await signInAsAdmin(request);
    await page.goto("/admin/proposals");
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
