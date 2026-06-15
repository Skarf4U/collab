/**
 * Creates (or reuses) the Collab Pro and Team Stripe products + monthly prices,
 * then prints the price ids to paste into .env.local. Idempotent: products are
 * matched by `metadata.planId` and prices by a stable `lookup_key`.
 *
 * Run with: npm run stripe:seed   (requires STRIPE_SECRET_KEY in .env.local)
 */
import Stripe from "stripe";

import { PLANS, type PlanId } from "../../lib/marketing/plans";

const secretKey = process.env.STRIPE_SECRET_KEY;
if (!secretKey) {
  console.error(
    "STRIPE_SECRET_KEY is not set. Add it to .env.local (prefer a restricted key, rk_...).",
  );
  process.exit(1);
}

const stripe = new Stripe(secretKey, { apiVersion: Stripe.API_VERSION });

async function findProductByPlan(planId: PlanId): Promise<Stripe.Product | null> {
  // List active products and match on metadata (avoids duplicates on re-run).
  for await (const product of stripe.products.list({ active: true, limit: 100 })) {
    if (product.metadata?.planId === planId) return product;
  }
  return null;
}

async function ensureProduct(
  planId: PlanId,
  name: string,
): Promise<Stripe.Product> {
  const existing = await findProductByPlan(planId);
  if (existing) {
    console.log(`• Reusing product for "${planId}": ${existing.id}`);
    return existing;
  }
  const product = await stripe.products.create({
    name,
    metadata: { planId },
  });
  console.log(`• Created product for "${planId}": ${product.id}`);
  return product;
}

async function ensureMonthlyPrice(
  product: Stripe.Product,
  planId: PlanId,
  unitAmount: number,
): Promise<Stripe.Price> {
  const lookupKey = `collab_${planId}_monthly`;

  const found = await stripe.prices.list({
    lookup_keys: [lookupKey],
    active: true,
    limit: 1,
  });
  if (found.data[0]) {
    console.log(`• Reusing price for "${planId}": ${found.data[0].id}`);
    return found.data[0];
  }

  const price = await stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: unitAmount,
    recurring: { interval: "month" },
    lookup_key: lookupKey,
    metadata: { planId },
  });
  console.log(`• Created price for "${planId}": ${price.id}`);
  return price;
}

async function main() {
  const envLines: string[] = [];

  for (const plan of PLANS) {
    const product = await ensureProduct(plan.id, `Collab ${plan.name}`);
    const price = await ensureMonthlyPrice(
      product,
      plan.id,
      plan.priceMonthlyCents,
    );
    envLines.push(
      `STRIPE_PRICE_${plan.id.toUpperCase()}_MONTHLY=${price.id}`,
    );
  }

  console.log("\nAdd these to .env.local:\n");
  console.log(envLines.join("\n"));
  console.log(
    "\nNext: enable the Customer Portal in the Stripe Dashboard and allow Pro <-> Team plan switching.",
  );
}

main().catch((error) => {
  console.error("Stripe seed failed:", error);
  process.exit(1);
});
