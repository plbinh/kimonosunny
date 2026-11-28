import { after } from "next/server";

import { errorResponse, readJson } from "@/lib/api";
import { manageTokenSchema } from "@/lib/booking/schema";
import { manageService } from "@/lib/booking/server";
import { notifyGuestCancelled } from "@/lib/email/notify";

/** The guest cancels from their emailed link; the deposit is refunded by the 3-day policy. */
export async function POST(request: Request) {
  try {
    const { token } = await readJson(request, manageTokenSchema);
    const { db, manage } = manageService();
    const { booking, refund, view } = await manage.cancel(token, new Date());
    after(() => notifyGuestCancelled(booking, refund, { db }).catch((error) => console.error("Cancellation emails failed", error)));
    return Response.json({ view, refund });
  } catch (error) {
    return errorResponse(error);
  }
}
