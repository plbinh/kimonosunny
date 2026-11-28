import { errorResponse, readJson } from "@/lib/api";
import { bookingIdSchema } from "@/lib/booking/schema";
import { bookingService } from "@/lib/booking/server";
import { createDepositOrder } from "@/lib/payments/paypal";

export async function POST(request: Request) {
  try {
    const { bookingId } = await readJson(request, bookingIdSchema);
    const booking = await bookingService().holdForPayment(bookingId, new Date());
    const orderId = await createDepositOrder(booking);
    return Response.json({ orderId, holdExpiresAt: booking.holdExpiresAt });
  } catch (error) {
    return errorResponse(error);
  }
}
