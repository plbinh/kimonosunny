import { z } from "zod";

import { errorResponse, readJson } from "@/lib/api";
import { bookingIdSchema } from "@/lib/booking/schema";
import { announceConfirmed, bookingService, toPublicBooking } from "@/lib/booking/server";
import { captureDepositOrder } from "@/lib/payments/paypal";

const schema = bookingIdSchema.extend({ orderId: z.string().min(5).max(40) });

export async function POST(request: Request) {
  try {
    const { bookingId, orderId } = await readJson(request, schema);
    const booking = await bookingService().getBooking(bookingId);
    const payment = await captureDepositOrder(orderId, booking);
    const confirmed = await bookingService().confirmBooking(bookingId, payment, new Date());
    announceConfirmed(confirmed);
    return Response.json(toPublicBooking(confirmed));
  } catch (error) {
    return errorResponse(error);
  }
}
