import type { Locale } from "@/i18n/config";

import { slotKey, type BookingStore, type Payment } from "./store";
import type { Booking, PaymentProvider, Quote } from "./types";

/** The part of Cloudflare D1's API the store uses. A D1Database binding satisfies it. */
export type SqlStatement = {
  bind(...values: unknown[]): SqlStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
};

export type SqlDatabase = { prepare(query: string): SqlStatement };

type Row = {
  id: string;
  reference: string;
  status: Booking["status"];
  created_at: string;
  hold_expires_at: string;
  date: string;
  time: string;
  guests: number;
  locale: Locale;
  quote: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  contact_notes: string;
  payment_provider: PaymentProvider | null;
  payment_reference: string | null;
  payment_amount: number | null;
  payment_currency: string | null;
  paid_at: string | null;
};

function toBooking(row: Row): Booking {
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    createdAt: row.created_at,
    holdExpiresAt: row.hold_expires_at,
    date: row.date,
    time: row.time,
    guests: Number(row.guests),
    quote: JSON.parse(row.quote) as Quote,
    contact: { name: row.contact_name, email: row.contact_email, phone: row.contact_phone, notes: row.contact_notes },
    locale: row.locale,
    ...(row.payment_provider && row.payment_reference
      ? {
          payment: {
            provider: row.payment_provider,
            reference: row.payment_reference,
            amount: Number(row.payment_amount),
            currency: row.payment_currency ?? "",
            paidAt: row.paid_at ?? "",
          },
        }
      : {}),
  };
}

/** Guests of other bookings holding places in the same slot as the row being written. */
const OTHERS_HOLDING = `(SELECT COALESCE(SUM(o.guests), 0) FROM bookings o
  WHERE o.date = bookings.date AND o.time = bookings.time AND o.id <> bookings.id
    AND (o.status = 'confirmed' OR o.hold_expires_at > ?))`;

/**
 * Bookings in Cloudflare D1 (SQLite), shared by every Worker instance. D1 runs one statement at a time,
 * so each check-and-write below is a single statement and cannot overbook a slot.
 */
export function createSqlBookingStore(db: SqlDatabase): BookingStore {
  return {
    async get(id) {
      const row = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first<Row>();
      return row ? toBooking(row) : null;
    },

    async heldGuests(from, to, now) {
      const { results } = await db
        .prepare(
          `SELECT date, time, SUM(guests) AS guests FROM bookings
           WHERE date BETWEEN ? AND ? AND (status = 'confirmed' OR hold_expires_at > ?)
           GROUP BY date, time`,
        )
        .bind(from, to, now.toISOString())
        .all<{ date: string; time: string; guests: number }>();
      return new Map(results.map((r) => [slotKey(r.date, r.time), Number(r.guests)]));
    },

    async insertIfFits(booking, limit, now) {
      try {
        const { meta } = await db
          .prepare(
            `INSERT INTO bookings (id, reference, status, created_at, hold_expires_at, date, time, guests, locale, quote,
               contact_name, contact_email, contact_phone, contact_notes)
             SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
             WHERE ? + (SELECT COALESCE(SUM(guests), 0) FROM bookings
               WHERE date = ? AND time = ? AND (status = 'confirmed' OR hold_expires_at > ?)) <= ?`,
          )
          .bind(
            booking.id,
            booking.reference,
            booking.status,
            booking.createdAt,
            booking.holdExpiresAt,
            booking.date,
            booking.time,
            booking.guests,
            booking.locale,
            JSON.stringify(booking.quote),
            booking.contact.name,
            booking.contact.email,
            booking.contact.phone,
            booking.contact.notes,
            booking.guests,
            booking.date,
            booking.time,
            now.toISOString(),
            limit,
          )
          .run();
        return meta.changes === 1 ? "inserted" : "full";
      } catch (error) {
        if (/UNIQUE constraint failed: bookings\.reference/.test(String(error))) return "duplicate";
        throw error;
      }
    },

    async renewHoldIfFits(id, holdExpiresAt, limit, now) {
      const { meta } = await db
        .prepare(
          `UPDATE bookings SET hold_expires_at = ?
           WHERE id = ? AND status = 'pending' AND guests + ${OTHERS_HOLDING} <= ?`,
        )
        .bind(holdExpiresAt, id, now.toISOString(), limit)
        .run();
      return meta.changes === 1;
    },

    async confirmIfFits(id, payment: Payment, limit, now) {
      const at = now.toISOString();
      const { meta } = await db
        .prepare(
          `UPDATE bookings SET status = 'confirmed', payment_provider = ?, payment_reference = ?, payment_amount = ?,
             payment_currency = ?, paid_at = ?
           WHERE id = ? AND status = 'pending' AND (hold_expires_at > ? OR guests + ${OTHERS_HOLDING} <= ?)`,
        )
        .bind(payment.provider, payment.reference, payment.amount, payment.currency, payment.paidAt, id, at, at, limit)
        .run();
      return meta.changes === 1;
    },
  };
}
