import type { Booking } from "./types";

export type Payment = NonNullable<Booking["payment"]>;

export type InsertResult = "inserted" | "full" | "duplicate";

/** Guests the shop can take: per "date time" or "date *" rules, else the default, else the built-in number. */
export type CapacityRules = { defaultCapacity: number | null; rules: Map<string, number> };

/**
 * Where bookings are kept. Every write that takes places in a slot checks the slot and writes in one
 * step, so two guests booking at the same moment can never push a slot past `limit`.
 * `limit` is how many guests the slot can still take from website bookings.
 */
export type BookingStore = {
  get(id: string): Promise<Booking | null>;
  /** Guests holding places at `now`, per "YYYY-MM-DD HH:mm" slot, for dates from `from` to `to`. */
  heldGuests(from: string, to: string, now: Date): Promise<Map<string, number>>;
  /** Adds a booking if the guests already holding its slot plus its own stay within `limit`. */
  insertIfFits(booking: Booking, limit: number, now: Date): Promise<InsertResult>;
  /** Moves a pending booking's hold to `holdExpiresAt` if its slot still fits it. */
  renewHoldIfFits(id: string, holdExpiresAt: string, limit: number, now: Date): Promise<boolean>;
  /** Confirms a pending booking if it still holds its places, or its slot still fits it. */
  confirmIfFits(id: string, payment: Payment, limit: number, now: Date): Promise<boolean>;
  /** Moves a confirmed booking to another slot if that slot still fits it. Clears its sent reminder. */
  moveIfFits(id: string, date: string, time: string, limit: number, now: Date): Promise<boolean>;
  /** Capacity the shop set for dates from `from` to `to`. */
  capacity(from: string, to: string): Promise<CapacityRules>;
};

export const slotKey = (date: string, time: string) => `${date} ${time}`;

/** A booking takes places unless it was cancelled, or is pending past its hold. */
export const isHolding = (booking: Booking, now: Date) =>
  booking.status !== "cancelled" &&
  (booking.status !== "pending" || new Date(booking.holdExpiresAt).getTime() > now.getTime());

/**
 * Keeps bookings in this process only. Used when no database is bound (plain `next dev` or `next start`):
 * on Cloudflare every Worker instance would have its own copy, so production uses the D1 store.
 */
export function createBookingStore(): BookingStore {
  const bookings = new Map<string, Booking>();

  const othersHolding = (booking: Pick<Booking, "id" | "date" | "time">, now: Date) =>
    [...bookings.values()]
      .filter((b) => b.id !== booking.id && b.date === booking.date && b.time === booking.time && isHolding(b, now))
      .reduce((sum, b) => sum + b.guests, 0);

  const fits = (booking: Pick<Booking, "id" | "date" | "time" | "guests">, limit: number, now: Date) =>
    othersHolding(booking, now) + booking.guests <= limit;

  return {
    async get(id) {
      const booking = bookings.get(id);
      return booking ? structuredClone(booking) : null;
    },

    async heldGuests(from, to, now) {
      const held = new Map<string, number>();
      for (const b of bookings.values()) {
        if (b.date < from || b.date > to || !isHolding(b, now)) continue;
        const key = slotKey(b.date, b.time);
        held.set(key, (held.get(key) ?? 0) + b.guests);
      }
      return held;
    },

    async insertIfFits(booking, limit, now) {
      if ([...bookings.values()].some((b) => b.reference === booking.reference)) return "duplicate";
      if (!fits(booking, limit, now)) return "full";
      bookings.set(booking.id, structuredClone(booking));
      return "inserted";
    },

    async renewHoldIfFits(id, holdExpiresAt, limit, now) {
      const booking = bookings.get(id);
      if (!booking || booking.status !== "pending" || !fits(booking, limit, now)) return false;
      bookings.set(id, { ...booking, holdExpiresAt });
      return true;
    },

    async confirmIfFits(id, payment, limit, now) {
      const booking = bookings.get(id);
      if (!booking || booking.status !== "pending") return false;
      if (!isHolding(booking, now) && !fits(booking, limit, now)) return false;
      bookings.set(id, { ...booking, status: "confirmed", payment: { ...payment } });
      return true;
    },

    async moveIfFits(id, date, time, limit, now) {
      const booking = bookings.get(id);
      if (!booking || booking.status !== "confirmed" || !fits({ ...booking, date, time }, limit, now)) return false;
      const moved: Booking = { ...booking, date, time };
      delete moved.reminderSentAt;
      bookings.set(id, moved);
      return true;
    },

    async capacity() {
      return { defaultCapacity: null, rules: new Map() };
    },
  };
}
