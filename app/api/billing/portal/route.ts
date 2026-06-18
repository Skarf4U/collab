import { jsonError, jsonOk, requireBrandMember } from "@/lib/api";
import { appBaseUrl, getStripe } from "@/lib/billing/stripe";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST() {
  const ctx = await requireBrandMember("billing:manage");
  if (ctx instanceof Response) return ctx;

  const brand = await prisma.brand.findUnique({
    where: { id: ctx.brandId },
    select: { stripeCustomerId: true },
  });
  if (!brand?.stripeCustomerId) {
    return jsonError("No billing account yet. Start a subscription first.", 409);
  }

  try {
    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: brand.stripeCustomerId,
      return_url: `${appBaseUrl()}/admin/settings/billing`,
    });
    return jsonOk({ url: session.url });
  } catch (error) {
    if (error instanceof Error && /not configured/i.test(error.message)) {
      return jsonError("Billing is not configured.", 503);
    }
    console.error("[billing/portal] failed", error);
    return jsonError("Could not open the billing portal. Try again.", 502);
  }
}
