import { findPlan } from "@/data/pricing";
import { defaultLocale } from "@/i18n/config";

import { getDayAvailability, getMonthAvailability, mockBookedGuests, type BookedGuests } from "./availability";
import { bookingConfig } from "./config";
import { BookingError } from "./errors";
import { computeQuote } from "./pricing";
import type { BookingStore } from "./store";
import { isValidDate, monthOf } from "./time";
import type { Booking, BookingRequest, PaymentRecord, PublicBooking } from "./types";

const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `SK-${[...bytes].map((b) => REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length]).join("")}`;
}

const holdUntil = (now: Date) => new Date(now.getTime() + bookingConfig.holdMinutes * 60_000).toISOString();

export function createBookingService(store: BookingStore, options: { baseline?: BookedGuests } = {}) {
  const baseline = options.baseline ?? mockBookedGuests;

  const isHolding = (booking: Booking, now: Date) =>
    booking.status === "confirmed" || new Date(booking.holdExpiresAt).getTime() > now.getTime();

  const bookedAt = (date: string, time: string, now: Date, excludeId?: string) =>
    baseline(date, time) +
    store
      .all()
      .filter((b) => b.id !== excludeId && b.date === date && b.time === time && isHolding(b, now))
      .reduce((sum, b) => sum + b.guests, 0);

  const hasRoom = (booking: Booking, now: Date) =>
    bookedAt(booking.date, booking.time, now, booking.id) + booking.guests <= bookingConfig.slotCapacity;

  const require = (id: string) => {
    const booking = store.get(id);
    if (!booking) throw new BookingError("not_found", "We could not find this booking.");
    return booking;
  };

  return {
    dayAvailability(date: string, guests: number, now: Date) {
      return getDayAvailability({ date, guests, now, booked: (d, t) => bookedAt(d, t, now) });
    },

    monthAvailability(month: string, guests: number, now: Date) {
      return getMonthAvailability({ month, guests, now, booked: (d, t) => bookedAt(d, t, now) });
    },

    createBooking(request: BookingRequest, now: Date): Booking {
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
        booked: (d, t) => bookedAt(d, t, now),
      });
      const slot = day.slots.find((s) => s.time === request.time);
      if (!slot || slot.reason === "past") {
        throw new BookingError("slot_unavailable", "This time is not available. Please choose another one.");
      }
      if (!slot.available) {
        throw new BookingError("slot_full", "This time has just filled up. Please choose another one.");
      }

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
      store.save(booking);
      return booking;
    },

    holdForPayment(id: string, now: Date): Booking {
      const booking = require(id);
      if (booking.status === "confirmed") {
        throw new BookingError("already_paid", "This booking has already been paid.");
      }
      if (isHolding(booking, now)) return booking;
      if (!hasRoom(booking, now)) {
        throw new BookingError("hold_expired", "Your hold has expired and the time is no longer available.");
      }
      const renewed = { ...booking, holdExpiresAt: holdUntil(now) };
      store.save(renewed);
      return renewed;
    },

    confirmBooking(id: string, payment: PaymentRecord, now: Date): Booking {
      const booking = require(id);
      if (booking.status === "confirmed") {
        if (booking.payment?.provider === payment.provider && booking.payment.reference === payment.reference) {
          return booking;
        }
        throw new BookingError("already_paid", "This booking has already been paid.");
      }
      if (payment.currency !== "JPY" || payment.amount !== booking.quote.deposit) {
        throw new BookingError("amount_mismatch", "The amount paid does not match the deposit.");
      }
      if (!isHolding(booking, now) && !hasRoom(booking, now)) {
        throw new BookingError(
          "slot_taken",
          "Your payment went through, but the time was taken while the hold had expired. We will contact you to rebook or refund.",
        );
      }
      const confirmed: Booking = {
        ...booking,
        status: "confirmed",
        payment: { ...payment, paidAt: now.toISOString() },
      };
      store.save(confirmed);
      return confirmed;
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
