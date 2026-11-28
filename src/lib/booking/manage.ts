import { cancelAndRefund, FREE_CHANGE_DAYS, policyRefund, daysUntilVisit, recordAudit, type Refunder } from "./cancellation";
import { BookingError } from "./errors";
import { toPublicBooking, type BookingService } from "./service";
import { toBooking, type BookingRow, type SqlDatabase } from "./sql-store";
import { addDays, tokyoEpoch } from "./time";
import type { Booking, PublicBooking } from "./types";

/** What the guest sees on the page their emailed link opens, and what they may do there. */
export type ManageView = {
  booking: PublicBooking;
  /** Confirmed and the visit has not started. */
  canCancel: boolean;
  /** Deposit returned if the guest cancels now. */
  refundIfCancelled: number;
  /** Confirmed and 3 or more days before the visit. */
  canChange: boolean;
  /** Last day on which the guest can change the time or cancel with the deposit back. */
  freeUntil: string;
  /** Deposit returned, for a cancelled booking. */
  refunded: number | null;
};

export type GuestRefund = { amount: number; status: "none" | "sent" | "failed" | "manual" };

/** Shown in the admin as the reason of a cancellation the guest made. */
export const GUEST_CANCEL_REASON = "Khách tự huỷ qua link trong email";

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Makes a new secret link token for a booking, for the emails sent to the guest. Only its hash is
 * stored, so the database alone cannot be used to change bookings. Earlier tokens keep working.
 */
export async function issueManageToken(db: SqlDatabase, bookingId: string, now: Date) {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  await db
    .prepare("INSERT INTO manage_tokens (token_hash, booking_id, created_at) VALUES (?, ?, ?)")
    .bind(await hashToken(token), bookingId, now.toISOString())
    .run();
  return token;
}

const canCancel = (booking: Booking, now: Date) =>
  booking.status === "confirmed" && tokyoEpoch(booking.date, booking.time) > now.getTime();

const canChange = (booking: Booking, now: Date) =>
  booking.status === "confirmed" && daysUntilVisit(booking, now) >= FREE_CHANGE_DAYS;

function view(booking: Booking, now: Date): ManageView {
  return {
    booking: toPublicBooking(booking),
    canCancel: canCancel(booking, now),
    refundIfCancelled: policyRefund(booking, now),
    canChange: canChange(booking, now),
    freeUntil: addDays(booking.date, -FREE_CHANGE_DAYS),
    refunded: booking.status === "cancelled" ? (booking.refund?.amount ?? 0) : null,
  };
}

/** What a guest can do with their booking from the link in their emails, under the 3-day policy. */
export function createManageService(db: SqlDatabase, deps: { bookings: BookingService; refund: Refunder }) {
  const read = async (id: string) => {
    const row = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first<BookingRow>();
    if (!row) throw new BookingError("link_invalid", "This link is not valid.");
    return toBooking(row);
  };

  const find = async (token: string) => {
    const row = /^[A-Za-z0-9_-]{20,100}$/.test(token)
      ? await db
          .prepare("SELECT booking_id FROM manage_tokens WHERE token_hash = ?")
          .bind(await hashToken(token))
          .first<{ booking_id: string }>()
      : null;
    if (!row) throw new BookingError("link_invalid", "This link is not valid.");
    return read(row.booking_id);
  };

  return {
    async view(token: string, now: Date) {
      return view(await find(token), now);
    },

    /** Cancels and refunds by the policy. A deposit taken at the shop is left for the shop to return. */
    async cancel(token: string, now: Date) {
      const booking = await find(token);
      if (!canCancel(booking, now)) {
        throw new BookingError("cancel_closed", "This booking can no longer be cancelled online.");
      }
      const amount = policyRefund(booking, now);
      const automatic = booking.payment && booking.payment.provider !== "manual";
      const result = await cancelAndRefund(
        db,
        booking,
        { actor: "guest", reason: GUEST_CANCEL_REASON, amount, refund: automatic ? deps.refund : undefined },
        now,
      );
      if (result === "conflict") {
        throw new BookingError("cancel_closed", "This booking can no longer be cancelled online.");
      }
      const status: GuestRefund["status"] =
        amount === 0 ? "none" : result === "refund_failed" ? "failed" : automatic ? "sent" : "manual";
      const cancelled = await read(booking.id);
      return { booking: cancelled, refund: { amount, status } satisfies GuestRefund, view: view(cancelled, now) };
    },

    /** Moves the booking to a time with room, if the visit is still 3 or more days away. */
    async reschedule(token: string, to: { date: string; time: string }, now: Date) {
      const booking = await find(token);
      if (!canChange(booking, now)) {
        throw new BookingError("change_closed", "This booking can no longer be changed online.");
      }
      const moved = await deps.bookings.reschedule(booking.id, to, now);
      await recordAudit(
        db,
        "guest",
        "reschedule",
        booking.id,
        { from: `${booking.date} ${booking.time}`, to: `${moved.date} ${moved.time}` },
        now,
      );
      return { booking: moved, from: { date: booking.date, time: booking.time }, view: view(moved, now) };
    },
  };
}

export type ManageService = ReturnType<typeof createManageService>;
