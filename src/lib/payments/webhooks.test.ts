import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAdminService } from "@/lib/admin/service";
import { createBookingService } from "@/lib/booking/service";
import { createSqlBookingStore, type SqlDatabase } from "@/lib/booking/sql-store";
import { createTestDatabase } from "@/lib/booking/test-database";
import type { Booking, BookingRequest } from "@/lib/booking/types";

import { verifyPayPalWebhook } from "./paypal";
import { verifyStripeWebhook } from "./stripe";
import { fromPayPalEvent, fromStripeEvent, handlePaymentEvent, type PaymentAlert, type PaymentEvent } from "./webhooks";

const nineAmTokyo = new Date("2026-12-01T00:00:00Z");
const later = (minutes: number) => new Date(nineAmTokyo.getTime() + minutes * 60_000);

const stripeEvent = (type: string, object: Record<string, unknown>) =>
  ({ id: `evt_${type}`, type, data: { object } }) as unknown as Stripe.Event;

describe("reading provider events", () => {
  it("reads the Stripe events that matter and ignores the rest", () => {
    expect(
      fromStripeEvent(
        stripeEvent("payment_intent.succeeded", {
          id: "pi_1",
          amount_received: 3600,
          currency: "jpy",
          metadata: { bookingId: "b-1", reference: "SK-1" },
        }),
      ),
    ).toEqual({
      provider: "stripe",
      id: "evt_payment_intent.succeeded",
      type: "payment_intent.succeeded",
      kind: "paid",
      bookingId: "b-1",
      payment: { provider: "stripe", reference: "pi_1", amount: 3600, currency: "JPY" },
    });
    expect(fromStripeEvent(stripeEvent("charge.refunded", { id: "ch_1", payment_intent: "pi_1", amount_refunded: 3600 }))).toMatchObject({
      kind: "refunded",
      paymentReference: "pi_1",
      amount: 3600,
      reference: "ch_1",
    });
    expect(
      fromStripeEvent(stripeEvent("charge.dispute.created", { id: "dp_1", payment_intent: "pi_1", amount: 3600, reason: "fraudulent" })),
    ).toMatchObject({ kind: "disputed", paymentReference: "pi_1", amount: 3600, reference: "dp_1", reason: "fraudulent" });
    expect(fromStripeEvent(stripeEvent("customer.created", { id: "cus_1" }))).toMatchObject({ kind: "ignored" });
  });

  it("reads the PayPal events that matter and ignores the rest", () => {
    expect(
      fromPayPalEvent({
        id: "WH-1",
        event_type: "PAYMENT.CAPTURE.COMPLETED",
        resource: { id: "CAP123", status: "COMPLETED", amount: { currency_code: "JPY", value: "3600" }, custom_id: "b-1" },
      }),
    ).toEqual({
      provider: "paypal",
      id: "WH-1",
      type: "PAYMENT.CAPTURE.COMPLETED",
      kind: "paid",
      bookingId: "b-1",
      payment: { provider: "paypal", reference: "CAP123", amount: 3600, currency: "JPY" },
    });
    expect(
      fromPayPalEvent({
        id: "WH-2",
        event_type: "PAYMENT.CAPTURE.REFUNDED",
        resource: {
          id: "REF1",
          amount: { currency_code: "JPY", value: "3600" },
          links: [{ rel: "up", href: "https://api-m.paypal.com/v2/payments/captures/CAP123" }],
        },
      }),
    ).toMatchObject({ kind: "refunded", paymentReference: "CAP123", amount: 3600, reference: "REF1" });
    expect(
      fromPayPalEvent({
        id: "WH-3",
        event_type: "CUSTOMER.DISPUTE.CREATED",
        resource: {
          dispute_id: "PP-D-1",
          reason: "MERCHANDISE_OR_SERVICE_NOT_RECEIVED",
          dispute_amount: { currency_code: "JPY", value: "3600" },
          disputed_transactions: [{ seller_transaction_id: "CAP123" }],
        },
      }),
    ).toMatchObject({ kind: "disputed", paymentReference: "CAP123", amount: 3600, reference: "PP-D-1" });
    expect(fromPayPalEvent({ id: "WH-4", event_type: "CHECKOUT.ORDER.APPROVED", resource: {} })).toMatchObject({ kind: "ignored" });
  });
});

describe("handlePaymentEvent", () => {
  let db: SqlDatabase;
  let confirmed: Booking[];
  let alerts: PaymentAlert[];
  const bookings = () => createBookingService(createSqlBookingStore(db), { baseline: () => 0 });
  const handle = (event: PaymentEvent, now = later(5)) =>
    handlePaymentEvent(
      db,
      event,
      {
        bookings: bookings(),
        onConfirmed: (b) => void confirmed.push(b),
        alert: async (a) => void alerts.push(a),
      },
      now,
    );

  const request = (overrides: Partial<BookingRequest> = {}): BookingRequest => ({
    items: [{ planId: "standard", quantity: 2 }],
    photoshootId: null,
    date: "2026-12-10",
    time: "13:00",
    contact: { name: "Mai Tran", email: "mai@example.com", phone: "+82 10 1234 5678", notes: "" },
    locale: "ko",
    ...overrides,
  });

  const paid = (booking: Booking, reference = `pi_${booking.reference}`, amount = booking.quote.deposit): PaymentEvent => ({
    provider: "stripe",
    id: `evt_${reference}`,
    type: "payment_intent.succeeded",
    kind: "paid",
    bookingId: booking.id,
    payment: { provider: "stripe", reference, amount, currency: "JPY" },
  });

  const events = async () =>
    (
      await db
        .prepare("SELECT event_id, outcome, needs_action, booking_id FROM payment_events ORDER BY received_at, event_id")
        .bind()
        .all<{ event_id: string; outcome: string; needs_action: number; booking_id: string | null }>()
    ).results;

  beforeEach(() => {
    db = createTestDatabase();
    confirmed = [];
    alerts = [];
  });

  it("confirms a booking whose guest paid but never came back to the site, once", async () => {
    const booking = await bookings().createBooking(request(), nineAmTokyo);
    expect(await handle(paid(booking))).toBe("confirmed");
    expect((await bookings().getBooking(booking.id)).status).toBe("confirmed");
    expect(confirmed.map((b) => b.id)).toEqual([booking.id]);

    expect(await handle(paid(booking))).toBe("duplicate");
    expect(confirmed).toHaveLength(1);
    expect(await events()).toEqual([{ event_id: `evt_pi_${booking.reference}`, outcome: "confirmed", needs_action: 0, booking_id: booking.id }]);
  });

  it("accepts the payment the guest's browser already confirmed", async () => {
    const booking = await bookings().createBooking(request(), nineAmTokyo);
    const event = paid(booking);
    if (event.kind !== "paid") throw new Error("expected a payment");
    await bookings().confirmBooking(booking.id, event.payment, later(2));
    expect(await handle(event)).toBe("already_confirmed");
    expect(confirmed).toHaveLength(0);
    expect(alerts).toHaveLength(0);
  });

  it("alerts the shop when the deposit came in after the slot was taken", async () => {
    const booking = await bookings().createBooking(request({ items: [{ planId: "lace", quantity: 3 }] }), nineAmTokyo);
    await bookings().createBooking(request({ items: [{ planId: "lace", quantity: 6 }] }), later(16));
    expect(await handle(paid(booking), later(18))).toBe("slot_taken");
    expect(alerts.map((a) => a.title)).toEqual(["Khách đã trả cọc nhưng khung giờ đã hết chỗ"]);
    expect(alerts[0].rows).toContainEqual(["Mã lịch hẹn", booking.reference]);
    expect((await events())[0]).toMatchObject({ outcome: "slot_taken", needs_action: 1 });
  });

  it("alerts the shop when a booking is paid twice, or paid after it was cancelled", async () => {
    const booking = await bookings().createBooking(request(), nineAmTokyo);
    await handle(paid(booking));
    expect(await handle(paid(booking, "pi_second"))).toBe("paid_twice");

    const other = await bookings().createBooking(request({ time: "14:00" }), nineAmTokyo);
    await handle(paid(other));
    const admin = createAdminService(db, { refund: async () => ({ reference: "re_1" }) });
    await admin.cancel({ email: "owner@example.com", role: "owner" }, other.id, { reason: "", refund: "none" }, later(6));
    expect(await handle(paid(other, "pi_after_cancel"), later(7))).toBe("paid_after_cancel");
    expect(alerts.map((a) => a.title)).toEqual(["Khách trả cọc 2 lần cho một lịch hẹn", "Khách trả cọc cho lịch hẹn đã huỷ"]);
  });

  it("alerts the shop about an amount that does not match the deposit", async () => {
    const booking = await bookings().createBooking(request(), nineAmTokyo);
    expect(await handle(paid(booking, "pi_short", 100))).toBe("amount_mismatch");
    expect(alerts).toHaveLength(1);
  });

  it("records payments for other bookings or systems without alerting", async () => {
    expect(
      await handle({
        provider: "stripe",
        id: "evt_x",
        type: "payment_intent.succeeded",
        kind: "paid",
        bookingId: null,
        payment: { provider: "stripe", reference: "pi_x", amount: 500, currency: "JPY" },
      }),
    ).toBe("unknown_booking");
    expect(await handle({ provider: "stripe", id: "evt_y", type: "customer.created", kind: "ignored" })).toBe("ignored");
    expect(alerts).toHaveLength(0);
  });

  it("notes refunds and disputes on the booking, and alerts the shop about disputes", async () => {
    const booking = await bookings().createBooking(request(), nineAmTokyo);
    await handle(paid(booking));
    const base = { provider: "stripe" as const, paymentReference: `pi_${booking.reference}`, amount: booking.quote.deposit };
    expect(await handle({ ...base, id: "evt_r", type: "charge.refunded", kind: "refunded", reference: "ch_1" })).toBe("refund_recorded");
    expect(
      await handle({ ...base, id: "evt_d", type: "charge.dispute.created", kind: "disputed", reference: "dp_1", reason: "fraudulent" }),
    ).toBe("disputed");

    const { results } = await db
      .prepare("SELECT actor, action FROM audit_log WHERE booking_id = ? ORDER BY id")
      .bind(booking.id)
      .all<{ actor: string; action: string }>();
    expect(results).toEqual([
      { actor: "stripe", action: "provider_refund" },
      { actor: "stripe", action: "dispute" },
    ]);
    expect(alerts.map((a) => a.title)).toEqual(["Khách khiếu nại thanh toán (chargeback)"]);
  });
});

describe("webhook signatures", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("accepts a Stripe event signed with the endpoint secret, and nothing else", async () => {
    const payload = JSON.stringify({ id: "evt_1", object: "event", type: "payment_intent.succeeded", data: { object: {} } });
    const secret = "whsec_test_secret";
    const header = await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
    await expect(verifyStripeWebhook(payload, header, secret)).resolves.toMatchObject({ id: "evt_1" });
    await expect(verifyStripeWebhook(payload.replace("evt_1", "evt_2"), header, secret)).rejects.toThrow();
    await expect(verifyStripeWebhook(payload, header, "whsec_other")).rejects.toThrow();
  });

  it("asks PayPal to check the event exactly as it was received", async () => {
    vi.stubEnv("PAYPAL_CLIENT_ID", "client");
    vi.stubEnv("PAYPAL_CLIENT_SECRET", "secret");
    const calls: [string, RequestInit][] = [];
    let status = "SUCCESS";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push([url, init]);
        if (url.endsWith("/v1/oauth2/token")) return Response.json({ access_token: "token", expires_in: 3600 });
        return Response.json({ verification_status: status });
      }),
    );
    const raw = '{"id":"WH-1","event_type":"PAYMENT.CAPTURE.COMPLETED","resource":{"amount":{"value":"3600.00"}}}';
    const headers = new Headers({
      "paypal-auth-algo": "SHA256withRSA",
      "paypal-cert-url": "https://api.paypal.com/v1/notifications/certs/CERT",
      "paypal-transmission-id": "tid",
      "paypal-transmission-sig": "sig",
      "paypal-transmission-time": "2026-12-01T00:00:00Z",
    });

    expect(await verifyPayPalWebhook(headers, raw, "WEBHOOK-ID")).toBe(true);
    const [url, init] = calls.find(([u]) => u.includes("verify-webhook-signature"))!;
    expect(url).toBe("https://api-m.sandbox.paypal.com/v1/notifications/verify-webhook-signature");
    expect(String(init.body)).toContain(`"webhook_event":${raw}`);
    expect(JSON.parse(String(init.body))).toMatchObject({ webhook_id: "WEBHOOK-ID", transmission_id: "tid", auth_algo: "SHA256withRSA" });

    status = "FAILURE";
    expect(await verifyPayPalWebhook(headers, raw, "WEBHOOK-ID")).toBe(false);
    expect(await verifyPayPalWebhook(headers, "not json", "WEBHOOK-ID")).toBe(false);
    expect(await verifyPayPalWebhook(new Headers(), raw, "WEBHOOK-ID")).toBe(false);
  });
});
