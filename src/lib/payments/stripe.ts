import Stripe from "stripe";

import { BookingError } from "@/lib/booking/errors";
import type { Booking, PaymentRecord } from "@/lib/booking/types";

import { stripeSecretKey } from "./config";

let client: Stripe | null = null;

function stripe() {
  const key = stripeSecretKey();
  if (!key) throw new BookingError("payment_not_configured", "Card payments are not set up yet.");
  client ??= new Stripe(key);
  return client;
}

export async function createDepositIntent(booking: Booking) {
  const intent = await stripe().paymentIntents.create(
    {
      amount: booking.quote.deposit,
      currency: "jpy",
      automatic_payment_methods: { enabled: true },
      description: `Deposit ${booking.reference} — ${booking.date} ${booking.time}`,
      receipt_email: booking.contact.email,
      metadata: { bookingId: booking.id, reference: booking.reference },
    },
    { idempotencyKey: `deposit-${booking.id}-${booking.quote.deposit}` },
  );
  if (!intent.client_secret) throw new BookingError("payment_failed", "Could not start the card payment.");
  return intent.client_secret;
}

export async function verifyDepositIntent(paymentIntentId: string, booking: Booking): Promise<PaymentRecord> {
  if (!/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) {
    throw new BookingError("invalid_request", "Unknown payment.");
  }
  const intent = await stripe().paymentIntents.retrieve(paymentIntentId);
  if (intent.metadata.bookingId !== booking.id) {
    throw new BookingError("invalid_request", "This payment belongs to another booking.");
  }
  if (intent.status !== "succeeded") {
    throw new BookingError("payment_failed", "The card payment has not completed.");
  }
  return {
    provider: "stripe",
    reference: intent.id,
    amount: intent.amount_received,
    currency: intent.currency.toUpperCase(),
  };
}

/** Returns `amount` yen of a card deposit and gives the refund id. Safe to retry for the same booking. */
export async function refundCardPayment(paymentIntentId: string, amount: number, booking: Booking) {
  const refund = await stripe().refunds.create(
    { payment_intent: paymentIntentId, amount, metadata: { bookingId: booking.id, reference: booking.reference } },
    { idempotencyKey: `refund-${booking.id}-${amount}` },
  );
  return refund.id;
}

/**
 * Checks a webhook's Stripe-Signature against the endpoint's signing secret (STRIPE_WEBHOOK_SECRET)
 * and returns the event. Uses Web Crypto, which Workers provide.
 */
export function verifyStripeWebhook(payload: string, signature: string, secret: string) {
  return Stripe.webhooks.constructEventAsync(payload, signature, secret, undefined, Stripe.createSubtleCryptoProvider());
}
