import { getDictionary } from "@/i18n/dictionaries/load";
import { toBooking, type BookingRow, type SqlDatabase } from "@/lib/booking/sql-store";
import { addDays, tokyoToday } from "@/lib/booking/time";
import type { Booking } from "@/lib/booking/types";

import { sendEmail, type EmailMessage } from "./send";
import { guestEmail, shopEmail } from "./templates";

type Send = (message: EmailMessage) => Promise<unknown>;

/** Marks an email as sent before sending it, so two requests never send the same one twice. */
async function claim(db: SqlDatabase, id: string, column: "confirmation_sent_at" | "reminder_sent_at", now: Date) {
  const { meta } = await db
    .prepare(`UPDATE bookings SET ${column} = ? WHERE id = ? AND ${column} IS NULL`)
    .bind(now.toISOString(), id)
    .run();
  return meta.changes === 1;
}

/**
 * Emails the guest (in their language) and the shop (SHOP_EMAIL) about a confirmed booking.
 * With a database, each booking is announced only once even if its payment is confirmed twice.
 */
export async function notifyBookingConfirmed(
  booking: Booking,
  deps: { db?: SqlDatabase; send?: Send; env?: Record<string, string | undefined>; now?: Date } = {},
) {
  const send = deps.send ?? sendEmail;
  const env = deps.env ?? process.env;
  if (deps.db && !(await claim(deps.db, booking.id, "confirmation_sent_at", deps.now ?? new Date()))) return;
  if (booking.contact.email) await send(guestEmail("confirmed", booking, await getDictionary(booking.locale)));
  if (env.SHOP_EMAIL) await send(shopEmail(booking, env.SHOP_EMAIL));
}

/** Reminds every confirmed guest coming tomorrow (Tokyo time) who has not been reminded. Returns how many. */
export async function sendDueReminders(db: SqlDatabase, now: Date, send: Send = sendEmail) {
  const tomorrow = addDays(tokyoToday(now), 1);
  const { results } = await db
    .prepare(
      `SELECT * FROM bookings WHERE date = ? AND status = 'confirmed' AND reminder_sent_at IS NULL AND contact_email <> ''
       ORDER BY time`,
    )
    .bind(tomorrow)
    .all<BookingRow>();
  let sent = 0;
  for (const row of results) {
    const booking = toBooking(row);
    if (!(await claim(db, booking.id, "reminder_sent_at", now))) continue;
    await send(guestEmail("reminder", booking, await getDictionary(booking.locale)));
    sent += 1;
  }
  return sent;
}
