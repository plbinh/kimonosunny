import { BookingError } from "@/lib/booking/errors";
import type { Booking, PaymentRecord } from "@/lib/booking/types";

import { paypalCredentials } from "./config";

type Token = { value: string; expiresAt: number };
let token: Token | null = null;

function credentials() {
  const creds = paypalCredentials();
  if (!("clientId" in creds)) {
    throw new BookingError("payment_not_configured", "PayPal is not set up yet.");
  }
  const base = creds.environment === "production" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  return { ...creds, base };
}

async function accessToken() {
  const { clientId, clientSecret, base } = credentials();
  if (token && token.expiresAt > Date.now() + 60_000) return { value: token.value, base };
  const response = await fetch(`${base}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!response.ok) throw new BookingError("payment_failed", "Could not connect to PayPal.");
  const data = (await response.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return { value: token.value, base };
}

async function paypalRequest<T>(path: string, body: unknown, requestId: string): Promise<T> {
  const { value, base } = await accessToken();
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${value}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": requestId,
      Prefer: "return=representation",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as T & { details?: { issue?: string }[] };
  if (!response.ok) {
    const issue = data.details?.[0]?.issue;
    throw new BookingError(
      issue === "INSTRUMENT_DECLINED" ? "payment_declined" : "payment_failed",
      issue === "INSTRUMENT_DECLINED" ? "PayPal declined this payment method." : "PayPal could not complete the payment.",
    );
  }
  return data;
}

export async function createDepositOrder(booking: Booking) {
  const order = await paypalRequest<{ id: string }>(
    "/v2/checkout/orders",
    {
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: booking.reference,
          custom_id: booking.id,
          description: `Kimono rental deposit ${booking.reference} — ${booking.date} ${booking.time}`,
          amount: { currency_code: "JPY", value: String(booking.quote.deposit) },
        },
      ],
    },
    `order-${booking.id}-${booking.quote.deposit}`,
  );
  return order.id;
}

type CapturedOrder = {
  id: string;
  status: string;
  purchase_units: {
    custom_id?: string;
    payments?: { captures?: { id: string; status: string; amount: { currency_code: string; value: string } }[] };
  }[];
};

export async function captureDepositOrder(orderId: string, booking: Booking): Promise<PaymentRecord> {
  if (!/^[A-Z0-9]{10,30}$/.test(orderId)) throw new BookingError("invalid_request", "Unknown PayPal order.");
  const order = await paypalRequest<CapturedOrder>(`/v2/checkout/orders/${orderId}/capture`, {}, `capture-${orderId}`);
  const unit = order.purchase_units[0];
  const capture = unit?.payments?.captures?.[0];
  if (order.status !== "COMPLETED" || capture?.status !== "COMPLETED") {
    throw new BookingError("payment_failed", "PayPal has not completed the payment.");
  }
  if (unit.custom_id && unit.custom_id !== booking.id) {
    throw new BookingError("invalid_request", "This payment belongs to another booking.");
  }
  return {
    provider: "paypal",
    reference: capture.id,
    amount: Number(capture.amount.value),
    currency: capture.amount.currency_code,
  };
}

/** Returns `amount` yen of a captured PayPal payment and gives the refund id. */
export async function refundCapture(captureId: string, amount: number, booking: Booking) {
  if (!/^[A-Z0-9]{10,30}$/.test(captureId)) throw new BookingError("invalid_request", "Unknown PayPal capture.");
  const refund = await paypalRequest<{ id: string; status: string }>(
    `/v2/payments/captures/${captureId}/refund`,
    { amount: { currency_code: "JPY", value: String(amount) }, note_to_payer: `Booking ${booking.reference} cancelled` },
    `refund-${booking.id}`,
  );
  return refund.id;
}

const SIGNATURE_HEADERS = ["auth-algo", "cert-url", "transmission-id", "transmission-sig", "transmission-time"] as const;

/**
 * Asks PayPal whether a webhook really came from it, for the webhook with id PAYPAL_WEBHOOK_ID.
 * The event goes back exactly as received: PayPal checks the signature against those bytes.
 */
export async function verifyPayPalWebhook(headers: Headers, rawBody: string, webhookId: string) {
  const [authAlgo, certUrl, transmissionId, transmissionSig, transmissionTime] = SIGNATURE_HEADERS.map((name) =>
    headers.get(`paypal-${name}`),
  );
  if (!authAlgo || !certUrl || !transmissionId || !transmissionSig || !transmissionTime) return false;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
  } catch {
    return false;
  }
  const q = JSON.stringify;
  const body =
    `{"auth_algo":${q(authAlgo)},"cert_url":${q(certUrl)},"transmission_id":${q(transmissionId)},` +
    `"transmission_sig":${q(transmissionSig)},"transmission_time":${q(transmissionTime)},` +
    `"webhook_id":${q(webhookId)},"webhook_event":${rawBody}}`;
  const { value, base } = await accessToken();
  const response = await fetch(`${base}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: { Authorization: `Bearer ${value}`, "Content-Type": "application/json" },
    body,
    cache: "no-store",
  });
  if (!response.ok) return false;
  const data = (await response.json().catch(() => ({}))) as { verification_status?: string };
  return data.verification_status === "SUCCESS";
}
