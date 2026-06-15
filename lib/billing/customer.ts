import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/billing/stripe";

/**
 * Returns the brand's Stripe customer id, creating (and persisting) one on
 * first use. Reuses any existing `Brand.stripeCustomerId`.
 */
export async function getOrCreateStripeCustomer(
  brand: {
    id: string;
    companyName: string;
    stripeCustomerId: string | null;
  },
  email?: string,
): Promise<string> {
  if (brand.stripeCustomerId) return brand.stripeCustomerId;

  const stripe = getStripe();
  const customer = await stripe.customers.create({
    name: brand.companyName,
    email: email || undefined,
    metadata: { brandId: brand.id },
  });

  await prisma.brand.update({
    where: { id: brand.id },
    data: { stripeCustomerId: customer.id },
  });

  return customer.id;
}
