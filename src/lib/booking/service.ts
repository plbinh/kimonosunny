import { findPlan } from "@/data/pricing";
import { defaultLocale } from "@/i18n/config";

import { getDayAvailability, getMonthAvailability, type BookedGuests, type SlotCapacity } from "./availability";
import { bookingConfig } from "./config";
import { BookingError } from "./errors";
import { computeQuote } from "./pricing";
import { isHolding, slotKey, type BookingStore, type CapacityRules } from "./store";
import { isValidDate, monthDates, monthOf } from "./time";
import type { Booking, BookingRequest, PaymentRecord, PublicBooking, QuoteLine } from "./types";

const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `SK-${[...bytes].map((b) => REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length]).join("")}`;
}

const holdUntil = (now: Date) => new Date(now.getTime() + bookingConfig.holdMinutes * 60_000).toISOString();

/** Capacity of a slot: its own rule, else its day's rule, else the shop's default, else the built-in number. */
export function capacityFrom({ defaultCapacity, rules }: CapacityRules): SlotCapacity {
  return (date, time) =>
    rules.get(slotKey(date, time)) ?? rules.get(slotKey(date, "*")) ?? defaultCapacity ?? bookingConfig.slotCapacity;
}

const noBaseline: BookedGuests = () => 0;

/** Yukata and other seasonal plans can only be booked in their months. */
function checkSeason(lines: QuoteLine[], date: string) {
  for (const line of lines) {
    const months = line.kind === "plan" ? findPlan(line.id)?.seasonalMonths : undefined;
    if (months && !months.includes(monthOf(date))) {
      throw new BookingError("out_of_season", `${line.name} is only available from June to September.`);
    }
  }
}

/**
 * `baseline` adds guests booked elsewhere to every slot. The demo uses made-up numbers so the calendar
 * looks busy (see DEMO_BUSY_SLOTS); real use leaves it at zero.
 */
export function createBookingService(store: BookingStore, options: { baseline?: BookedGuests } = {}) {
  const baseline = options.baseline ?? noBaseline;

  const slotsBetween = async (from: string, to: string, now: Date) => {
    const [held, rules] = await Promise.all([store.heldGuests(from, to, now), store.capacity(from, to)]);
    const capacity = capacityFrom(rules);
    const booked: BookedGuests = (date, time) => baseline(date, time) + (held.get(slotKey(date, time)) ?? 0);
    /** Places website bookings may still take in a slot. */
    const limit = (date: string, time: string) => capacity(date, time) - baseline(date, time);
    return { booked, capacity, limit };
  };

  const limitFor = async (date: string, time: string, now: Date) => (await slotsBetween(date, date, now)).limit(date, time);

  /** The slots of a date, after checking that `time` is a slot guests can book now with room for `guests`. */
  const openSlot = async (date: string, time: string, guests: number, now: Date) => {
    const slots = await slotsBetween(date, date, now);
    const slot = getDayAvailability({ date, guests, now, ...slots }).slots.find((s) => s.time === time);
    if (!slot || slot.reason === "past" || slot.reason === "closed") {
      throw new BookingError("slot_unavailable", "This time is not available. Please choose another one.");
    }
    if (!slot.available) {
      throw new BookingError("slot_full", "This time has just filled up. Please choose another one.");
    }
    return slots;
  };

  const require = async (id: string) => {
    const booking = await store.get(id);
    if (!booking) throw new BookingError("not_found", "We could not find this booking.");
    return booking;
  };

  return {
    async dayAvailability(date: string, guests: number, now: Date) {
      const { booked, capacity } = await slotsBetween(date, date, now);
      return getDayAvailability({ date, guests, now, booked, capacity });
    },

    async monthAvailability(month: string, guests: number, now: Date) {
      const dates = monthDates(month);
      const { booked, capacity } = await slotsBetween(dates[0], dates[dates.length - 1], now);
      return getMonthAvailability({ month, guests, now, booked, capacity });
    },

    async createBooking(request: BookingRequest, now: Date): Promise<Booking> {
      const quote = computeQuote(request);
      if (!isValidDate(request.date)) {
        throw new BookingError("slot_unavailable", "This date is not available.");
      }

      checkSeason(quote.lines, request.date);
      const slots = await openSlot(request.date, request.time, quote.guests, now);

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
        const result = await store.insertIfFits(booking, slots.limit(booking.date, booking.time), now);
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
      if (await store.renewHoldIfFits(id, holdExpiresAt, await limitFor(booking.date, booking.time, now), now)) {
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
      if (await store.confirmIfFits(id, paid, await limitFor(booking.date, booking.time, now), now)) {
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

    /** Moves a confirmed booking to another time, under the same rules as a new booking. */
    async reschedule(id: string, to: { date: string; time: string }, now: Date): Promise<Booking> {
      const booking = await require(id);
      if (booking.status !== "confirmed") {
        throw new BookingError("change_closed", "This booking can no longer be changed online.");
      }
      if (booking.date === to.date && booking.time === to.time) {
        throw new BookingError("same_time", "Your booking is already at this time.");
      }
      if (!isValidDate(to.date)) throw new BookingError("slot_unavailable", "This date is not available.");
      checkSeason(booking.quote.lines, to.date);
      const slots = await openSlot(to.date, to.time, booking.guests, now);
      if (await store.moveIfFits(id, to.date, to.time, slots.limit(to.date, to.time), now)) {
        return require(id);
      }
      if ((await require(id)).status !== "confirmed") {
        throw new BookingError("change_closed", "This booking can no longer be changed online.");
      }
      throw new BookingError("slot_full", "This time has just filled up. Please choose another one.");
    },

    getBooking(id: string) {
      return require(id);
    },
  };
}

export type BookingService = ReturnType<typeof createBookingService>;

export function toPublicBooking(booking: Booking): PublicBooking {
  const [user, domain] = booking.contact.email.split("@");
  const status = booking.status === "pending" || booking.status === "cancelled" ? booking.status : "confirmed";
  const payment = booking.payment;
  return {
    id: booking.id,
    reference: booking.reference,
    status,
    createdAt: booking.createdAt,
    holdExpiresAt: booking.holdExpiresAt,
    date: booking.date,
    time: booking.time,
    guests: booking.guests,
    quote: booking.quote,
    locale: booking.locale,
    contact: { name: booking.contact.name, email: `${user.slice(0, 2)}•••@${domain}` },
    ...(payment
      ? {
          payment: {
            provider: payment.provider,
            reference: payment.reference,
            amount: payment.amount,
            currency: payment.currency,
            paidAt: payment.paidAt,
          },
        }
      : {}),
  };
}
