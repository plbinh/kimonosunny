import type { SqlDatabase } from "./sql-store";
import type { Payment } from "./store";
import { daysBetween, tokyoToday } from "./time";
import type { Booking } from "./types";

/** Sends a deposit back to the guest and returns the provider's refund id. */
export type Refunder = (payment: Payment, amount: number, booking: Booking) => Promise<{ reference: string }>;

/** Up to this many days before the visit, guests can change or cancel and get the whole deposit back. */
export const FREE_CHANGE_DAYS = 3;

export const daysUntilVisit = (booking: Booking, now: Date) => daysBetween(tokyoToday(now), booking.date);

/** The deposit returned by the cancellation policy: all of it up to 3 days before the visit, none after. */
export const policyRefund = (booking: Booking, now: Date) =>
  daysUntilVisit(booking, now) >= FREE_CHANGE_DAYS ? (booking.payment?.amount ?? 0) : 0;

/** Who did what to a booking, shown in the admin. `actor` is an admin's email, "guest", "stripe" or "paypal". */
export function recordAudit(
  db: SqlDatabase,
  actor: string,
  action: string,
  bookingId: string | null,
  detail: Record<string, unknown>,
  now: Date,
) {
  return db
    .prepare("INSERT INTO audit_log (at, actor, action, booking_id, detail) VALUES (?, ?, ?, ?, ?)")
    .bind(now.toISOString(), actor, action, bookingId, JSON.stringify(detail))
    .run();
}

/**
 * Cancels `booking` if it is still in the state it was read in, which frees its places, then sends
 * `amount` of the deposit back through `refund`. Without `refund`, the amount is recorded for the shop
 * to return by hand. The booking stays cancelled when the refund fails.
 */
export async function cancelAndRefund(
  db: SqlDatabase,
  booking: Booking,
  options: { actor: string; reason: string; amount: number; refund?: Refunder },
  now: Date,
): Promise<"cancelled" | "conflict" | "refund_failed"> {
  const { actor, reason, amount, refund } = options;
  const { meta } = await db
    .prepare(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = ?, cancel_reason = ?, refund_amount = ?
       WHERE id = ? AND status = ?`,
    )
    .bind(now.toISOString(), reason, amount, booking.id, booking.status)
    .run();
  if (meta.changes !== 1) return "conflict";
  await recordAudit(db, actor, "cancel", booking.id, { reason, refund: amount }, now);

  if (amount > 0 && booking.payment && refund) {
    try {
      const { reference } = await refund(booking.payment, amount, booking);
      await db.prepare("UPDATE bookings SET refund_reference = ? WHERE id = ?").bind(reference, booking.id).run();
      await recordAudit(db, actor, "refund", booking.id, { amount, reference }, now);
    } catch (error) {
      await recordAudit(db, actor, "refund_failed", booking.id, { amount, error: String(error).slice(0, 300) }, now);
      return "refund_failed";
    }
  }
  return "cancelled";
}
