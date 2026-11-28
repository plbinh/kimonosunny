import { errorResponse, readJson } from "@/lib/api";
import { bookingRequestSchema } from "@/lib/booking/schema";
import { bookingService, toPublicBooking } from "@/lib/booking/server";

export async function POST(request: Request) {
  try {
    const input = await readJson(request, bookingRequestSchema);
    const booking = await bookingService().createBooking(input, new Date());
    return Response.json(toPublicBooking(booking), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
