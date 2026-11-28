import { SITE_URL } from "@/data/contact";
import { getDictionary } from "@/i18n/dictionaries/load";
import { localePath } from "@/i18n/paths";
import { issueManageToken, type GuestRefund } from "@/lib/booking/manage";
import { toBooking, type BookingRow, type SqlDatabase } from "@/lib/booking/sql-store";
import { addDays, tokyoToday } from "@/lib/booking/time";
import type { Booking } from "@/lib/booking/types";

import { sendEmail, type EmailMessage } from "./send";
import { guestEmail, paymentAlertEmail, shopChangeEmail, shopEmail } from "./templates";

type Send = (message: EmailMessage) => Promise<unknown>;
type Deps = { db?: SqlDatabase; send?: Send; env?: Record<string, string | undefined>; now?: Date };

/** A new link to the page where the guest can change or cancel. Needs the database that keeps the links. */
async function manageUrl(db: SqlDatabase | undefined, booking: Booking, now: Date) {
  if (!db) return undefined;
  const token = await issueManageToken(db, booking.id, now);
  return `${SITE_URL}${localePath(booking.locale, "/book/manage")}?token=${token}`;
}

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
export async function notifyBookingConfirmed(booking: Booking, deps: Deps = {}) {
  const send = deps.send ?? sendEmail;
  const env = deps.env ?? process.env;
  const now = deps.now ?? new Date();
  if (deps.db && !(await claim(deps.db, booking.id, "confirmation_sent_at", now))) return;
  if (booking.contact.email) {
    const url = await manageUrl(deps.db, booking, now);
    await send(guestEmail("confirmed", booking, await getDictionary(booking.locale), { manageUrl: url }));
  }
  if (env.SHOP_EMAIL) await send(shopEmail(booking, env.SHOP_EMAIL));
}

/** After a guest moved their booking from the emailed link: the new details to them, and a note to the shop. */
export async function notifyGuestRescheduled(booking: Booking, from: { date: string; time: string }, deps: Deps = {}) {
  const send = deps.send ?? sendEmail;
  const env = deps.env ?? process.env;
  const url = await manageUrl(deps.db, booking, deps.now ?? new Date());
  await send(guestEmail("rescheduled", booking, await getDictionary(booking.locale), { manageUrl: url }));
  if (env.SHOP_EMAIL) await send(shopChangeEmail(booking, env.SHOP_EMAIL, { from }));
}

/** After a guest cancelled from the emailed link: what happens to the deposit, to them and to the shop. */
export async function notifyGuestCancelled(booking: Booking, refund: GuestRefund, deps: Deps = {}) {
  const send = deps.send ?? sendEmail;
  const env = deps.env ?? process.env;
  await send(guestEmail("cancelled", booking, await getDictionary(booking.locale), { refund }));
  if (env.SHOP_EMAIL) await send(shopChangeEmail(booking, env.SHOP_EMAIL, { refund }));
}

/** Emails the shop about a payment a person has to deal with. Nothing is sent without SHOP_EMAIL. */
export async function notifyPaymentAlert(alert: { title: string; rows: [string, string][] }, deps: Deps = {}) {
  const send = deps.send ?? sendEmail;
  const env = deps.env ?? process.env;
  if (env.SHOP_EMAIL) await send(paymentAlertEmail(env.SHOP_EMAIL, alert));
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
    const url = await manageUrl(db, booking, now);
    await send(guestEmail("reminder", booking, await getDictionary(booking.locale), { manageUrl: url }));
    sent += 1;
  }
  return sent;
}
