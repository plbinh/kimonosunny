import { findPlan } from "@/data/pricing";
import { defaultLocale } from "@/i18n/config";

import { getDayAvailability, getMonthAvailability, mockBookedGuests, type BookedGuests } from "./availability";
import { bookingConfig } from "./config";
import { BookingError } from "./errors";
import { computeQuote } from "./pricing";
import { isHolding, slotKey, type BookingStore } from "./store";
import { isValidDate, monthDates, monthOf } from "./time";
import type { Booking, BookingRequest, PaymentRecord, PublicBooking } from "./types";

const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `SK-${[...bytes].map((b) => REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length]).join("")}`;
}

const holdUntil = (now: Date) => new Date(now.getTime() + bookingConfig.holdMinutes * 60_000).toISOString();

export function createBookingService(store: BookingStore, options: { baseline?: BookedGuests } = {}) {
  const baseline = options.baseline ?? mockBookedGuests;

  /** Places website bookings may still take in a slot (the baseline stands for bookings made elsewhere). */
  const limitFor = (date: string, time: string) => bookingConfig.slotCapacity - baseline(date, time);

  const bookedBetween = async (from: string, to: string, now: Date): Promise<BookedGuests> => {
    const held = await store.heldGuests(from, to, now);
    return (date, time) => baseline(date, time) + (held.get(slotKey(date, time)) ?? 0);
  };

  const require = async (id: string) => {
    const booking = await store.get(id);
    if (!booking) throw new BookingError("not_found", "We could not find this booking.");
    return booking;
  };

  return {
    async dayAvailability(date: string, guests: number, now: Date) {
      return getDayAvailability({ date, guests, now, booked: await bookedBetween(date, date, now) });
    },

    async monthAvailability(month: string, guests: number, now: Date) {
      const dates = monthDates(month);
      const booked = await bookedBetween(dates[0], dates[dates.length - 1], now);
      return getMonthAvailability({ month, guests, now, booked });
    },

    async createBooking(request: BookingRequest, now: Date): Promise<Booking> {
      const quote = computeQuote(request);
      if (!isValidDate(request.date)) {
        throw new BookingError("slot_unavailable", "This date is not available.");
      }

      for (const line of quote.lines) {
        const months = line.kind === "plan" ? findPlan(line.id)?.seasonalMonths : undefined;
        if (months && !months.includes(monthOf(request.date))) {
          throw new BookingError("out_of_season", `${line.name} is only available from June to September.`);
        }
      }

      const day = getDayAvailability({
        date: request.date,
        guests: quote.guests,
        now,
        booked: await bookedBetween(request.date, request.date, now),
      });
      const slot = day.slots.find((s) => s.time === request.time);
      if (!slot || slot.reason === "past") {
        throw new BookingError("slot_unavailable", "This time is not available. Please choose another one.");
      }
      if (!slot.available) {
        throw new BookingError("slot_full", "This time has just filled up. Please choose another one.");
      }

      // References are short, so on the rare clash with an existing one, draw another.
      for (let attempt = 0; attempt < 5; attempt++) {
        const booking: Booking = {
          id: crypto.randomUUID(),
          reference: makeReference(),
          status: "pending",
          createdAt: now.toISOString(),
          holdExpiresAt: holdUntil(now),
          date: request.date,
          time: request.time,
          guests: quote.guests,
          quote,
          contact: {
            name: request.contact.name.trim(),
            email: request.contact.email.trim(),
            phone: request.contact.phone.trim(),
            notes: request.contact.notes.trim(),
          },
          locale: request.locale ?? defaultLocale,
        };
        const result = await store.insertIfFits(booking, limitFor(booking.date, booking.time), now);
        if (result === "inserted") return booking;
        if (result === "full") {
          throw new BookingError("slot_full", "This time has just filled up. Please choose another one.");
        }
      }
      throw new Error("Could not find a free booking reference.");
    },

    async holdForPayment(id: string, now: Date): Promise<Booking> {
      const booking = await require(id);
      if (booking.status === "confirmed") {
        throw new BookingError("already_paid", "This booking has already been paid.");
      }
      if (isHolding(booking, now)) return booking;
      const holdExpiresAt = holdUntil(now);
      if (await store.renewHoldIfFits(id, holdExpiresAt, limitFor(booking.date, booking.time), now)) {
        return { ...booking, holdExpiresAt };
      }
      if ((await require(id)).status === "confirmed") {
        throw new BookingError("already_paid", "This booking has already been paid.");
      }
      throw new BookingError("hold_expired", "Your hold has expired and the time is no longer available.");
    },

    async confirmBooking(id: string, payment: PaymentRecord, now: Date): Promise<Booking> {
      const samePayment = (b: Booking) =>
        b.payment?.provider === payment.provider && b.payment.reference === payment.reference;

      const booking = await require(id);
      if (booking.status === "confirmed") {
        if (samePayment(booking)) return booking;
        throw new BookingError("already_paid", "This booking has already been paid.");
      }
      if (payment.currency !== "JPY" || payment.amount !== booking.quote.deposit) {
        throw new BookingError("amount_mismatch", "The amount paid does not match the deposit.");
      }

      const paid = { ...payment, paidAt: now.toISOString() };
      if (await store.confirmIfFits(id, paid, limitFor(booking.date, booking.time), now)) {
        return { ...booking, status: "confirmed", payment: paid };
      }

      // Someone confirmed it at the same moment (the same payment arriving twice), or the slot is gone.
      const current = await require(id);
      if (current.status === "confirmed") {
        if (samePayment(current)) return current;
        throw new BookingError("already_paid", "This booking has already been paid.");
      }
      throw new BookingError(
        "slot_taken",
        "Your payment went through, but the time was taken while the hold had expired. We will contact you to rebook or refund.",
      );
    },

    getBooking(id: string) {
      return require(id);
    },
  };
}

export type BookingService = ReturnType<typeof createBookingService>;

export function toPublicBooking(booking: Booking): PublicBooking {
  const [user, domain] = booking.contact.email.split("@");
  return {
    ...booking,
    contact: { name: booking.contact.name, email: `${user.slice(0, 2)}•••@${domain}` },
  };
}
