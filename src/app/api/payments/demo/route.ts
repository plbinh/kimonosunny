import { z } from "zod";

import { errorResponse, readJson } from "@/lib/api";
import { BookingError } from "@/lib/booking/errors";
import { bookingIdSchema } from "@/lib/booking/schema";
import { announceConfirmed, bookingService, toPublicBooking } from "@/lib/booking/server";
import { getPaymentClientConfig } from "@/lib/payments/config";

const schema = bookingIdSchema.extend({
  method: z.enum(["stripe", "paypal"]),
  outcome: z.enum(["success", "decline"]),
});

export async function POST(request: Request) {
  try {
    const { bookingId, method, outcome } = await readJson(request, schema);
    if (getPaymentClientConfig()[method].mode !== "demo") {
      throw new BookingError("invalid_request", "Demo payments are off because real payments are set up.");
    }
    const now = new Date();
    const booking = await bookingService().holdForPayment(bookingId, now);
    await new Promise((resolve) => setTimeout(resolve, 900));
    if (outcome === "decline") {
      throw new BookingError("payment_declined", "Your card was declined (demo). Try again or use another method.");
    }
    const confirmed = await bookingService().confirmBooking(
      bookingId,
      { provider: "demo", reference: `demo_${method}_${crypto.randomUUID().slice(0, 8)}`, amount: booking.quote.deposit, currency: "JPY" },
      new Date(),
    );
    announceConfirmed(confirmed);
    return Response.json(toPublicBooking(confirmed));
  } catch (error) {
    return errorResponse(error);
  }
}
