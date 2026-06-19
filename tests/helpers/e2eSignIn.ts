import type { APIRequestContext } from "@playwright/test";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "password123";

export async function signInAsAdmin(request: APIRequestContext) {
  const response = await request.post("/api/e2e/sign-in", {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });

  if (!response.ok()) {
    throw new Error(`E2E sign-in failed: ${response.status()}`);
  }
}
