import { z } from "zod";

import { errorResponse, readJson } from "@/lib/api";
import { bookingIdSchema } from "@/lib/booking/schema";
import { announceConfirmed, bookingService, toPublicBooking } from "@/lib/booking/server";
import { verifyDepositIntent } from "@/lib/payments/stripe";

const schema = bookingIdSchema.extend({ paymentIntentId: z.string().min(3).max(100) });

export async function POST(request: Request) {
  try {
    const { bookingId, paymentIntentId } = await readJson(request, schema);
    const booking = await bookingService().getBooking(bookingId);
    const payment = await verifyDepositIntent(paymentIntentId, booking);
    const confirmed = await bookingService().confirmBooking(bookingId, payment, new Date());
    announceConfirmed(confirmed);
    return Response.json(toPublicBooking(confirmed));
  } catch (error) {
    return errorResponse(error);
  }
}
