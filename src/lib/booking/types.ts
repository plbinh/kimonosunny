import type { Locale } from "@/i18n/config";

export type Selection = {
  items: { planId: string; quantity: number }[];
  photoshootId?: string | null;
};

export type QuoteLine = {
  kind: "plan" | "photoshoot";
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  fromPrice: boolean;
};

export type Quote = {
  lines: QuoteLine[];
  guests: number;
  total: number;
  deposit: number;
  balance: number;
  depositRate: number;
  hasRangePrice: boolean;
};

export type Contact = {
  name: string;
  email: string;
  phone: string;
  notes: string;
};

export type BookingRequest = Selection & {
  date: string;
  time: string;
  contact: Contact;
  /** Language the guest booked in. Defaults to English. */
  locale?: Locale;
};

export type PaymentProvider = "stripe" | "paypal" | "demo";

export type PaymentRecord = {
  provider: PaymentProvider;
  reference: string;
  amount: number;
  currency: string;
};

export type Booking = {
  id: string;
  reference: string;
  status: "pending" | "confirmed";
  createdAt: string;
  holdExpiresAt: string;
  date: string;
  time: string;
  guests: number;
  quote: Quote;
  contact: Contact;
  locale: Locale;
  payment?: PaymentRecord & { paidAt: string };
};

export type SlotStatus = "past" | "full";

export type Slot = {
  time: string;
  remaining: number;
  available: boolean;
  reason?: SlotStatus;
};

export type DayStatus = "past" | "closed" | "out-of-range" | "full" | "limited" | "available";

export type DayAvailability = {
  date: string;
  status: DayStatus;
  slots: Slot[];
};

export type PublicBooking = Omit<Booking, "contact"> & {
  contact: { name: string; email: string };
};
