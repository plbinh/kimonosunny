import type { Refunder } from "@/lib/booking/cancellation";

import { refundCapture } from "./paypal";
import { refundCardPayment } from "./stripe";

/**
 * Sends a deposit back through the provider that took it. Demo payments refund instantly; a deposit the
 * shop took itself ("manual") is handed back at the counter, so it is only recorded.
 */
export const refundDeposit: Refunder = async (payment, amount, booking) => {
  switch (payment.provider) {
    case "stripe":
      return { reference: await refundCardPayment(payment.reference, amount, booking) };
    case "paypal":
      return { reference: await refundCapture(payment.reference, amount, booking) };
    case "demo":
      return { reference: `demo_refund_${crypto.randomUUID().slice(0, 8)}` };
    case "manual":
      return { reference: "manual" };
  }
};
