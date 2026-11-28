import { errorResponse, readJson } from "@/lib/api";
import { bookingIdSchema } from "@/lib/booking/schema";
import { bookingService } from "@/lib/booking/server";
import { createDepositIntent } from "@/lib/payments/stripe";

export async function POST(request: Request) {
  try {
    const { bookingId } = await readJson(request, bookingIdSchema);
    const booking = await bookingService().holdForPayment(bookingId, new Date());
    const clientSecret = await createDepositIntent(booking);
    return Response.json({ clientSecret, holdExpiresAt: booking.holdExpiresAt });
  } catch (error) {
    return errorResponse(error);
  }
}
