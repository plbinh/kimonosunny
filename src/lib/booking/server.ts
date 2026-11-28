import { getCloudflareContext } from "@opennextjs/cloudflare";
import { after } from "next/server";

import { notifyBookingConfirmed, notifyPaymentAlert } from "@/lib/email/notify";
import { refundDeposit } from "@/lib/payments/refund";
import type { PaymentAlert } from "@/lib/payments/webhooks";

import { mockBookedGuests } from "./availability";
import { BookingError } from "./errors";
import { createManageService } from "./manage";
import { createBookingService, type BookingService } from "./service";
import { createSqlBookingStore, type SqlDatabase } from "./sql-store";
import { createBookingStore, type BookingStore } from "./store";
import type { Booking } from "./types";

export { toPublicBooking } from "./service";

const globalForBooking = globalThis as typeof globalThis & {
  __kimonoMemoryStore?: BookingStore;
  __kimonoWarnedNoDatabase?: boolean;
};

/** The D1 database bound as `DB` in wrangler.jsonc, when running on Workers or `next dev` with bindings. */
export function boundDatabase(): SqlDatabase | undefined {
  try {
    return (getCloudflareContext().env as { DB?: SqlDatabase }).DB;
  } catch {
    return undefined;
  }
}

/**
 * The booking service for this request. Bookings live in D1; without a database binding (for example
 * `next start` outside Cloudflare) they fall back to this process's memory, with a warning.
 */
export function bookingService(): BookingService {
  // DEMO_BUSY_SLOTS=1 adds made-up guests to every slot so a demo calendar looks busy.
  const options = process.env.DEMO_BUSY_SLOTS === "1" ? { baseline: mockBookedGuests } : {};
  const db = boundDatabase();
  if (db) return createBookingService(createSqlBookingStore(db), options);
  if (!globalForBooking.__kimonoWarnedNoDatabase) {
    globalForBooking.__kimonoWarnedNoDatabase = true;
    console.warn("No D1 binding named DB: bookings are kept in memory and lost on restart.");
  }
  globalForBooking.__kimonoMemoryStore ??= createBookingStore();
  return createBookingService(globalForBooking.__kimonoMemoryStore, options);
}

/** Emails the guest and the shop after the response is sent, so a slow email never delays the guest. */
export function announceConfirmed(booking: Booking) {
  after(() =>
    notifyBookingConfirmed(booking, { db: boundDatabase() }).catch((error) => console.error("Booking emails failed", error)),
  );
}

/** What a guest can do from their emailed link. The links live in D1, so this needs the database. */
export function manageService() {
  const db = boundDatabase();
  if (!db) throw new BookingError("link_invalid", "This link is not valid.");
  return { db, manage: createManageService(db, { bookings: bookingService(), refund: refundDeposit }) };
}

/** For the Stripe and PayPal webhooks: the booking service, emails for confirmations, and alerts to the shop. */
export function paymentWebhookDeps() {
  return {
    bookings: bookingService(),
    onConfirmed: announceConfirmed,
    alert: async (alert: PaymentAlert) => {
      after(() => notifyPaymentAlert(alert).catch((error) => console.error("Payment alert email failed", error)));
    },
  };
}
