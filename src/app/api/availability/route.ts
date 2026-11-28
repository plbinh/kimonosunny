import type { NextRequest } from "next/server";

import { errorResponse } from "@/lib/api";
import { BookingError } from "@/lib/booking/errors";
import { availabilityQuerySchema } from "@/lib/booking/schema";
import { bookingService } from "@/lib/booking/server";

export async function GET(request: NextRequest) {
  try {
    const parsed = availabilityQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) throw new BookingError("invalid_request", "Ask for a date or a month and a guest count.");
    const now = new Date();
    const query = parsed.data;
    if ("date" in query) {
      return Response.json(await bookingService().dayAvailability(query.date, query.guests, now));
    }
    return Response.json({ month: query.month, days: await bookingService().monthAvailability(query.month, query.guests, now) });
  } catch (error) {
    return errorResponse(error);
  }
}
