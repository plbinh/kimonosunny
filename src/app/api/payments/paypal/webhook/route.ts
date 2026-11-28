import { boundDatabase, paymentWebhookDeps } from "@/lib/booking/server";
import { verifyPayPalWebhook } from "@/lib/payments/paypal";
import { fromPayPalEvent, handlePaymentEvent, type PayPalEvent } from "@/lib/payments/webhooks";

/**
 * PayPal webhook (Developer Dashboard → your app → Webhooks), checked with PayPal for PAYPAL_WEBHOOK_ID.
 * Events used: PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.REFUNDED, PAYMENT.CAPTURE.REVERSED,
 * CUSTOMER.DISPUTE.CREATED. A 5xx makes PayPal retry.
 */
export async function POST(request: Request) {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) return Response.json({ error: "PAYPAL_WEBHOOK_ID is not set" }, { status: 503 });
  const payload = await request.text();
  let verified = false;
  try {
    verified = await verifyPayPalWebhook(request.headers, payload, webhookId);
  } catch (error) {
    console.error("PayPal webhook check failed", error);
    return Response.json({ error: "could not verify" }, { status: 503 });
  }
  if (!verified) return Response.json({ error: "invalid signature" }, { status: 400 });

  const db = boundDatabase();
  if (!db) return Response.json({ error: "no database" }, { status: 503 });
  try {
    const outcome = await handlePaymentEvent(db, fromPayPalEvent(JSON.parse(payload) as PayPalEvent), paymentWebhookDeps(), new Date());
    return Response.json({ outcome });
  } catch (error) {
    console.error("PayPal webhook failed", error);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
