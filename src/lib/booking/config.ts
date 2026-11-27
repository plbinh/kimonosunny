export const bookingConfig = {
  depositRate: 0.3,
  depositRounding: 100,
  maxGuests: 6,
  slotCapacity: 8,
  firstSlot: "09:00",
  lastSlot: "16:00",
  slotMinutes: 30,
  leadTimeMinutes: 120,
  windowDays: 60,
  holdMinutes: 15,
  closedDates: ["12-31", "01-01"],
} as const;

export type BookingConfig = typeof bookingConfig;
