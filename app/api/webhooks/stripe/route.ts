import type Stripe from "stripe";

import { getStripe, webhookSecret } from "@/lib/billing/stripe";
import { syncSubscriptionFromStripe } from "@/lib/billing/syncSubscription";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/** Resolve a subscription id from a Checkout Session. */
function subscriptionIdFromSession(
  session: Stripe.Checkout.Session,
): string | null {
  const { subscription } = session;
  if (!subscription) return null;
  return typeof subscription === "string" ? subscription : subscription.id;
}

/** Resolve a subscription id from an Invoice (API 2026 nests it on parent). */
function subscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  const sub = invoice.parent?.subscription_details?.subscription;
  if (!sub) return null;
  return typeof sub === "string" ? sub : sub.id;
}

async function syncById(subscriptionId: string): Promise<void> {
  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  await syncSubscriptionFromStripe(subscription);
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing stripe-signature header.", { status: 400 });
  }

  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      webhookSecret(),
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Invalid signature.";
    return new Response(`Webhook signature verification failed: ${message}`, {
      status: 400,
    });
  }

  // Idempotency: short-circuit a previously-processed event.
  const existing = await prisma.stripeWebhookEvent.findUnique({
    where: { id: event.id },
    select: { id: true },
  });
  if (existing) return Response.json({ received: true, duplicate: true });

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const subscriptionId = subscriptionIdFromSession(session);
        if (subscriptionId) await syncById(subscriptionId);
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        await syncSubscriptionFromStripe(event.data.object);
        break;
      }
      case "invoice.paid":
      case "invoice.payment_failed": {
        const subscriptionId = subscriptionIdFromInvoice(event.data.object);
        if (subscriptionId) await syncById(subscriptionId);
        break;
      }
      default:
        // Unhandled event types are acknowledged so Stripe stops retrying.
        break;
    }
  } catch (error) {
    // Returning 500 makes Stripe retry; do NOT record the event id.
    console.error(`[webhooks/stripe] failed to process ${event.type}`, error);
    return new Response("Webhook handler error.", { status: 500 });
  }

  await prisma.stripeWebhookEvent.create({
    data: { id: event.id, type: event.type },
  });

  return Response.json({ received: true });
}
