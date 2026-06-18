import {
  jsonError,
  jsonOk,
  requireBrandMember,
  zodErrorResponse,
} from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { checkoutSchema } from "@/lib/validation/billingSchemas";
import { appBaseUrl, getStripe } from "@/lib/billing/stripe";
import { getOrCreateStripeCustomer } from "@/lib/billing/customer";
import { requireStripePriceId } from "@/lib/billing/stripePrices";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const ctx = await requireBrandMember("billing:manage");
  if (ctx instanceof Response) return ctx;

  const limit = rateLimit(`billing-checkout:${ctx.userId}`, {
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.ok) {
    return jsonError("Too many checkout attempts. Try again later.", 429, {
      retryAfterSeconds: limit.retryAfterSeconds,
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);
  const { planId } = parsed.data;

  const brand = await prisma.brand.findUnique({
    where: { id: ctx.brandId },
    select: { id: true, companyName: true, stripeCustomerId: true },
  });
  if (!brand) return jsonError("Brand not found.", 404);

  try {
    const stripe = getStripe();
    const priceId = requireStripePriceId(planId);
    const customerId = await getOrCreateStripeCustomer(brand, ctx.email);
    const baseUrl = appBaseUrl();

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        trial_period_days: 14,
        metadata: { brandId: brand.id, planId },
      },
      metadata: { brandId: brand.id, planId },
      allow_promotion_codes: true,
      success_url: `${baseUrl}/admin/settings/billing?checkout=success`,
      cancel_url: `${baseUrl}/pricing?checkout=canceled`,
    });

    if (!session.url) {
      return jsonError("Could not start checkout. Try again.", 502);
    }
    return jsonOk({ url: session.url });
  } catch (error) {
    if (error instanceof Error && /not configured/i.test(error.message)) {
      return jsonError("Billing is not configured.", 503);
    }
    console.error("[billing/checkout] failed", error);
    return jsonError("Could not start checkout. Try again.", 502);
  }
}
