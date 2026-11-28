import type { NextRequest } from "next/server";

import { errorResponse } from "@/lib/api";
import { bookingIdSchema } from "@/lib/booking/schema";
import { BookingError } from "@/lib/booking/errors";
import { bookingService, toPublicBooking } from "@/lib/booking/server";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/bookings/[id]">) {
  try {
    const { id } = await ctx.params;
    if (!bookingIdSchema.safeParse({ bookingId: id }).success) {
      throw new BookingError("not_found", "We could not find this booking.");
    }
    return Response.json(toPublicBooking(await bookingService().getBooking(id)));
  } catch (error) {
    return errorResponse(error);
  }
}
