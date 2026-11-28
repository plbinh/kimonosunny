import { getCloudflareContext } from "@opennextjs/cloudflare";

import { createBookingService, type BookingService } from "./service";
import { createSqlBookingStore, type SqlDatabase } from "./sql-store";
import { createBookingStore, type BookingStore } from "./store";

export { toPublicBooking } from "./service";

const globalForBooking = globalThis as typeof globalThis & {
  __kimonoMemoryStore?: BookingStore;
  __kimonoWarnedNoDatabase?: boolean;
};

/** The D1 database bound as `DB` in wrangler.jsonc, when running on Workers or `next dev` with bindings. */
function boundDatabase(): SqlDatabase | undefined {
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
  const db = boundDatabase();
  if (db) return createBookingService(createSqlBookingStore(db));
  if (!globalForBooking.__kimonoWarnedNoDatabase) {
    globalForBooking.__kimonoWarnedNoDatabase = true;
    console.warn("No D1 binding named DB: bookings are kept in memory and lost on restart.");
  }
  globalForBooking.__kimonoMemoryStore ??= createBookingStore();
  return createBookingService(globalForBooking.__kimonoMemoryStore);
}
