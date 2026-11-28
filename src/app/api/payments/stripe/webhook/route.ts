import type Stripe from "stripe";

import { boundDatabase, paymentWebhookDeps } from "@/lib/booking/server";
import { verifyStripeWebhook } from "@/lib/payments/stripe";
import { fromStripeEvent, handlePaymentEvent } from "@/lib/payments/webhooks";

/**
 * Stripe webhook (Dashboard → Developers → Webhooks), signed with STRIPE_WEBHOOK_SECRET. Events used:
 * payment_intent.succeeded, charge.refunded, charge.dispute.created. A 5xx makes Stripe retry.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "STRIPE_WEBHOOK_SECRET is not set" }, { status: 503 });
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = await verifyStripeWebhook(payload, request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return Response.json({ error: "invalid signature" }, { status: 400 });
  }
  const db = boundDatabase();
  if (!db) return Response.json({ error: "no database" }, { status: 503 });
  try {
    const outcome = await handlePaymentEvent(db, fromStripeEvent(event), paymentWebhookDeps(), new Date());
    return Response.json({ outcome });
  } catch (error) {
    console.error("Stripe webhook failed", error);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
