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

/** "manual": a deposit the shop took itself (cash, bank transfer) for a booking made in the admin. */
export type PaymentProvider = "stripe" | "paypal" | "demo" | "manual";

export type PaymentRecord = {
  provider: PaymentProvider;
  reference: string;
  amount: number;
  currency: string;
};

/**
 * pending: waiting for the deposit, holds its places until holdExpiresAt.
 * confirmed → checked_in (arrived) → completed (balance paid); or no_show; or cancelled (places released).
 */
export type BookingStatus = "pending" | "confirmed" | "checked_in" | "completed" | "no_show" | "cancelled";

export type BalanceMethod = "cash" | "card" | "other";

export type Booking = {
  id: string;
  reference: string;
  status: BookingStatus;
  createdAt: string;
  holdExpiresAt: string;
  date: string;
  time: string;
  guests: number;
  quote: Quote;
  contact: Contact;
  locale: Locale;
  payment?: PaymentRecord & { paidAt: string };
  /** Made by staff in the admin rather than by the guest online. */
  source?: "web" | "admin";
  checkedInAt?: string;
  completedAt?: string;
  balancePaid?: { amount: number; method: BalanceMethod };
  noShowAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  refund?: { amount: number; reference?: string };
  internalNotes?: string;
  reminderSentAt?: string;
};

export type SlotStatus = "past" | "full" | "closed";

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

/** What the guest's browser may see: no phone, a masked email, no staff notes or audit details. */
export type PublicBooking = Pick<
  Booking,
  "id" | "reference" | "createdAt" | "holdExpiresAt" | "date" | "time" | "guests" | "quote" | "locale"
> & {
  status: "pending" | "confirmed" | "cancelled";
  contact: { name: string; email: string };
  payment?: Pick<NonNullable<Booking["payment"]>, "provider" | "reference" | "amount" | "currency" | "paidAt">;
};
