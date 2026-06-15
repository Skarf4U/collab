import Stripe from "stripe";

let client: Stripe | null = null;

/**
 * Lazily-constructed Stripe client singleton. Throws a clear error when the
 * secret key is missing so route handlers can surface "billing is not
 * configured" rather than a 500. The API version is pinned to the SDK's
 * bundled version for type compatibility.
 */
export function getStripe(): Stripe {
  if (client) return client;

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "Billing is not configured. Set STRIPE_SECRET_KEY (prefer a restricted key, rk_...).",
    );
  }

  client = new Stripe(secretKey, {
    apiVersion: Stripe.API_VERSION,
    appInfo: { name: "collab" },
  });
  return client;
}

/** App base URL for building Stripe redirect (success/cancel/return) URLs. */
export function appBaseUrl(): string {
  return process.env.APP_BASE_URL ?? "http://localhost:3000";
}

export function webhookSecret(): string {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error(
      "Billing webhook is not configured. Set STRIPE_WEBHOOK_SECRET.",
    );
  }
  return secret;
}
