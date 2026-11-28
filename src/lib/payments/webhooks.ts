import type Stripe from "stripe";

import { formatYen } from "@/data/pricing";
import { recordAudit } from "@/lib/booking/cancellation";
import { BookingError } from "@/lib/booking/errors";
import type { BookingService } from "@/lib/booking/service";
import { toBooking, type BookingRow, type SqlDatabase } from "@/lib/booking/sql-store";
import type { Booking, PaymentRecord } from "@/lib/booking/types";

type Provider = "stripe" | "paypal";
type Base = { provider: Provider; id: string; type: string };

/** A Stripe or PayPal webhook event, reduced to what the shop cares about. */
export type PaymentEvent =
  | (Base & { kind: "paid"; bookingId: string | null; payment: PaymentRecord })
  | (Base & { kind: "refunded"; paymentReference: string; amount: number; reference: string })
  | (Base & { kind: "disputed"; paymentReference: string; amount: number; reference: string; reason: string })
  | (Base & { kind: "ignored" });

export type PaymentOutcome =
  | "duplicate"
  | "ignored"
  | "unknown_booking"
  | "confirmed"
  | "already_confirmed"
  | "slot_taken"
  | "paid_twice"
  | "paid_after_cancel"
  | "amount_mismatch"
  | "refund_recorded"
  | "disputed";

export type PaymentAlert = { title: string; rows: [string, string][] };

/** Outcomes a person at the shop has to deal with (refund, rebook, answer a dispute), with their alert title. */
export const ALERT_TITLES: Partial<Record<PaymentOutcome, string>> = {
  slot_taken: "Khách đã trả cọc nhưng khung giờ đã hết chỗ",
  paid_twice: "Khách trả cọc 2 lần cho một lịch hẹn",
  paid_after_cancel: "Khách trả cọc cho lịch hẹn đã huỷ",
  amount_mismatch: "Số tiền cọc không khớp",
  disputed: "Khách khiếu nại thanh toán (chargeback)",
};

const idOf = (value: string | { id: string } | null | undefined) => (typeof value === "string" ? value : (value?.id ?? null));

export function fromStripeEvent(event: Stripe.Event): PaymentEvent {
  const base = { provider: "stripe" as const, id: event.id, type: event.type };
  switch (event.type) {
    case "payment_intent.succeeded": {
      const intent = event.data.object;
      return {
        ...base,
        kind: "paid",
        bookingId: intent.metadata?.bookingId ?? null,
        payment: { provider: "stripe", reference: intent.id, amount: intent.amount_received, currency: intent.currency.toUpperCase() },
      };
    }
    case "charge.refunded": {
      const charge = event.data.object;
      const intent = idOf(charge.payment_intent);
      // amount_refunded is the total refunded so far on this charge.
      return intent ? { ...base, kind: "refunded", paymentReference: intent, amount: charge.amount_refunded, reference: charge.id } : { ...base, kind: "ignored" };
    }
    case "charge.dispute.created": {
      const dispute = event.data.object;
      const intent = idOf(dispute.payment_intent);
      return intent
        ? { ...base, kind: "disputed", paymentReference: intent, amount: dispute.amount, reference: dispute.id, reason: dispute.reason }
        : { ...base, kind: "ignored" };
    }
    default:
      return { ...base, kind: "ignored" };
  }
}

type PayPalAmount = { currency_code?: string; value?: string };
export type PayPalEvent = { id: string; event_type: string; resource: Record<string, unknown> };

export function fromPayPalEvent(event: PayPalEvent): PaymentEvent {
  const base = { provider: "paypal" as const, id: event.id, type: event.event_type };
  const resource = event.resource ?? {};
  const amountOf = (value: unknown) => Number((value as PayPalAmount | undefined)?.value ?? 0);
  switch (event.event_type) {
    case "PAYMENT.CAPTURE.COMPLETED": {
      const amount = resource.amount as PayPalAmount | undefined;
      return {
        ...base,
        kind: "paid",
        bookingId: typeof resource.custom_id === "string" ? resource.custom_id : null,
        payment: { provider: "paypal", reference: String(resource.id), amount: amountOf(amount), currency: amount?.currency_code ?? "" },
      };
    }
    case "PAYMENT.CAPTURE.REFUNDED":
    case "PAYMENT.CAPTURE.REVERSED": {
      // The resource is the refund; its "up" link points at the capture it returned money from.
      const links = (resource.links as { rel?: string; href?: string }[] | undefined) ?? [];
      const capture = links.find((l) => l.rel === "up")?.href?.match(/\/captures\/([A-Z0-9]+)/)?.[1];
      if (!capture) return { ...base, kind: "ignored" };
      const common = { paymentReference: capture, amount: amountOf(resource.amount), reference: String(resource.id) };
      return event.event_type === "PAYMENT.CAPTURE.REFUNDED"
        ? { ...base, kind: "refunded", ...common }
        : { ...base, kind: "disputed", ...common, reason: "reversed" };
    }
    case "CUSTOMER.DISPUTE.CREATED": {
      const transactions = (resource.disputed_transactions as { seller_transaction_id?: string }[] | undefined) ?? [];
      const capture = transactions[0]?.seller_transaction_id;
      if (!capture) return { ...base, kind: "ignored" };
      return {
        ...base,
        kind: "disputed",
        paymentReference: capture,
        amount: amountOf(resource.dispute_amount),
        reference: String(resource.dispute_id),
        reason: String(resource.reason ?? ""),
      };
    }
    default:
      return { ...base, kind: "ignored" };
  }
}

type Deps = {
  bookings: BookingService;
  /** Called when the webhook, not the guest's browser, confirmed a booking: send its emails. */
  onConfirmed?: (booking: Booking) => void;
  /** Tells the shop about an outcome that needs a person. */
  alert?: (alert: PaymentAlert) => Promise<void>;
};

/**
 * Applies one webhook event. Each event is handled once; a payment the guest's browser did not report
 * (closed tab, lost connection) still confirms its booking, and anything a person must sort out is
 * flagged in the admin and emailed to the shop. Throws on a database error so the provider retries.
 */
export async function handlePaymentEvent(db: SqlDatabase, event: PaymentEvent, deps: Deps, now: Date): Promise<PaymentOutcome> {
  const seen = await db
    .prepare("SELECT 1 AS seen FROM payment_events WHERE provider = ? AND event_id = ?")
    .bind(event.provider, event.id)
    .first();
  if (seen) return "duplicate";

  const byId = async (id: string) => {
    const row = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first<BookingRow>();
    return row ? toBooking(row) : null;
  };
  const byPayment = async (reference: string) => {
    const row = await db
      .prepare("SELECT * FROM bookings WHERE payment_provider = ? AND payment_reference = ?")
      .bind(event.provider, reference)
      .first<BookingRow>();
    return row ? toBooking(row) : null;
  };

  let outcome: PaymentOutcome = "ignored";
  let booking: Booking | null = null;
  const detail: Record<string, unknown> = {};

  if (event.kind === "paid") {
    Object.assign(detail, { amount: event.payment.amount, paymentReference: event.payment.reference });
    booking = event.bookingId ? await byId(event.bookingId) : null;
    if (!booking) outcome = "unknown_booking";
    else if (booking.payment?.provider === event.provider && booking.payment.reference === event.payment.reference) {
      outcome = "already_confirmed";
    } else if (booking.status === "cancelled") outcome = "paid_after_cancel";
    else if (booking.status !== "pending") outcome = "paid_twice";
    else {
      try {
        const done = await deps.bookings.confirmBooking(booking.id, event.payment, now);
        const wasOurs = done.payment?.reference === event.payment.reference;
        outcome = wasOurs ? "confirmed" : "paid_twice";
        if (wasOurs) deps.onConfirmed?.(done);
      } catch (error) {
        if (!(error instanceof BookingError)) throw error;
        outcome =
          error.code === "slot_taken"
            ? "slot_taken"
            : error.code === "amount_mismatch"
              ? "amount_mismatch"
              : error.code === "already_paid"
                ? "paid_twice"
                : "unknown_booking";
      }
    }
  } else if (event.kind === "refunded" || event.kind === "disputed") {
    Object.assign(detail, { amount: event.amount, paymentReference: event.paymentReference, reference: event.reference });
    if (event.kind === "disputed") detail.reason = event.reason;
    booking = await byPayment(event.paymentReference);
    outcome = event.kind === "refunded" ? "refund_recorded" : "disputed";
    if (booking) {
      await recordAudit(db, event.provider, event.kind === "refunded" ? "provider_refund" : "dispute", booking.id, detail, now);
    } else if (event.kind === "refunded") {
      outcome = "unknown_booking";
    }
  }

  const title = ALERT_TITLES[outcome];
  await db
    .prepare(
      `INSERT OR IGNORE INTO payment_events (provider, event_id, type, booking_id, received_at, outcome, needs_action, detail)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(event.provider, event.id, event.type, booking?.id ?? null, now.toISOString(), outcome, title ? 1 : 0, JSON.stringify(detail))
    .run();

  if (title && deps.alert) {
    const amount = typeof detail.amount === "number" ? formatYen(detail.amount) : "—";
    await deps.alert({
      title,
      rows: [
        ["Mã lịch hẹn", booking?.reference ?? "—"],
        ["Ngày giờ", booking ? `${booking.date} ${booking.time}` : "—"],
        ["Khách", booking ? `${booking.contact.name} · ${booking.contact.email}` : "—"],
        ["Số tiền", amount],
        ["Cổng thanh toán", event.provider === "stripe" ? "Stripe" : "PayPal"],
        ["Mã thanh toán", String(detail.paymentReference ?? "—")],
      ],
    });
  }
  return outcome;
}
