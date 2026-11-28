import { after } from "next/server";

import { errorResponse, readJson } from "@/lib/api";
import { manageRescheduleSchema } from "@/lib/booking/schema";
import { manageService } from "@/lib/booking/server";
import { notifyGuestRescheduled } from "@/lib/email/notify";

/** The guest moves their booking from their emailed link, 3 or more days before the visit. */
export async function POST(request: Request) {
  try {
    const { token, date, time } = await readJson(request, manageRescheduleSchema);
    const { db, manage } = manageService();
    const { booking, from, view } = await manage.reschedule(token, { date, time }, new Date());
    after(() => notifyGuestRescheduled(booking, from, { db }).catch((error) => console.error("Change emails failed", error)));
    return Response.json({ view });
  } catch (error) {
    return errorResponse(error);
  }
}
