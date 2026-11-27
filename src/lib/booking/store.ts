import type { Booking } from "./types";

export type BookingStore = {
  get(id: string): Booking | undefined;
  save(booking: Booking): void;
  all(): Booking[];
};

export function createBookingStore(): BookingStore {
  const bookings = new Map<string, Booking>();
  return {
    get: (id) => bookings.get(id),
    save: (booking) => {
      bookings.set(booking.id, booking);
    },
    all: () => [...bookings.values()],
  };
}
