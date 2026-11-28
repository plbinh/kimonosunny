import type { Locale } from "@/i18n/config";
import { tokyoToday } from "@/lib/booking/time";
import type { Booking } from "@/lib/booking/types";

/** Calling codes of the countries most guests come from, in Vietnamese like the rest of the admin. */
const CALLING_CODES: Record<string, string> = {
  "1": "Mỹ / Canada",
  "7": "Nga",
  "31": "Hà Lan",
  "33": "Pháp",
  "34": "Tây Ban Nha",
  "39": "Ý",
  "41": "Thụy Sĩ",
  "44": "Anh",
  "49": "Đức",
  "52": "Mexico",
  "55": "Brazil",
  "60": "Malaysia",
  "61": "Úc",
  "62": "Indonesia",
  "63": "Philippines",
  "64": "New Zealand",
  "65": "Singapore",
  "66": "Thái Lan",
  "81": "Nhật Bản",
  "82": "Hàn Quốc",
  "84": "Việt Nam",
  "86": "Trung Quốc",
  "91": "Ấn Độ",
  "852": "Hồng Kông",
  "853": "Ma Cao",
  "886": "Đài Loan",
  "971": "UAE",
};

/**
 * The guest's country, read from the calling code of their phone number ("+82 …" or "0082 …").
 * Only a hint: numbers written without a calling code give "Không rõ".
 */
export function countryOf(phone: string) {
  const text = phone.trim();
  if (!/^(?:\+|00)\s*\d/.test(text)) return "Không rõ";
  const digits = text.replace(/^(?:\+|00)/, "").replace(/\D/g, "");
  for (const length of [3, 2, 1]) {
    const country = CALLING_CODES[digits.slice(0, length)];
    if (country) return country;
  }
  return "Khác";
}

export type Report = {
  from: string;
  to: string;
  /** Bookings that are not cancelled. */
  bookings: number;
  guests: number;
  cancelled: number;
  money: {
    /** Every deposit paid for these visits, cancelled ones included. */
    depositsTaken: number;
    refunded: number;
    depositsKept: number;
    /** What the shop took at the counter. */
    balanceCollected: number;
    /** Still to take at the counter from guests who are booked or in the shop. */
    balanceDue: number;
    takings: number;
  };
  /** done: arrived; noShowRate: no-shows among visits that are over; unmarked: past and still "confirmed". */
  visits: { done: number; noShow: number; noShowRate: number | null; unmarked: number };
  plans: { id: string; name: string; quantity: number; amount: number }[];
  photoshoots: { id: string; name: string; count: number; amount: number }[];
  languages: { locale: Locale; bookings: number; guests: number }[];
  countries: { country: string; bookings: number; guests: number }[];
  sources: { web: number; admin: number };
};

type Tally = { bookings: number; guests: number };

const sortByCount = <T extends { bookings: number }>(rows: T[]) => rows.sort((a, b) => b.bookings - a.bookings);

/** Figures for the visits from `range.from` to `range.to`. Expects bookings that were paid or made by the shop. */
export function buildReport(all: Booking[], range: { from: string; to: string }, now: Date): Report {
  const today = tokyoToday(now);
  const active = all.filter((b) => b.status !== "cancelled" && b.status !== "pending");
  const sum = (items: Booking[], value: (b: Booking) => number) => items.reduce((total, b) => total + value(b), 0);

  const depositsTaken = sum(all, (b) => b.payment?.amount ?? 0);
  const refunded = sum(all, (b) => b.refund?.amount ?? 0);
  const balanceCollected = sum(active, (b) => b.balancePaid?.amount ?? 0);
  const balanceDue = sum(
    active.filter((b) => b.status === "confirmed" || b.status === "checked_in"),
    (b) => b.quote.total - (b.payment?.amount ?? 0),
  );

  const done = active.filter((b) => b.status === "checked_in" || b.status === "completed").length;
  const noShow = active.filter((b) => b.status === "no_show").length;

  const plans = new Map<string, Report["plans"][number]>();
  const photoshoots = new Map<string, Report["photoshoots"][number]>();
  const languages = new Map<Locale, Tally>();
  const countries = new Map<string, Tally>();
  const count = <K>(map: Map<K, Tally>, key: K, b: Booking) => {
    const tally = map.get(key) ?? { bookings: 0, guests: 0 };
    map.set(key, { bookings: tally.bookings + 1, guests: tally.guests + b.guests });
  };

  for (const b of active) {
    for (const line of b.quote.lines) {
      if (line.kind === "plan") {
        const row = plans.get(line.id) ?? { id: line.id, name: line.name, quantity: 0, amount: 0 };
        plans.set(line.id, { ...row, quantity: row.quantity + line.quantity, amount: row.amount + line.amount });
      } else {
        const row = photoshoots.get(line.id) ?? { id: line.id, name: line.name, count: 0, amount: 0 };
        photoshoots.set(line.id, { ...row, count: row.count + line.quantity, amount: row.amount + line.amount });
      }
    }
    count(languages, b.locale, b);
    count(countries, countryOf(b.contact.phone), b);
  }

  return {
    ...range,
    bookings: active.length,
    guests: sum(active, (b) => b.guests),
    cancelled: all.filter((b) => b.status === "cancelled").length,
    money: {
      depositsTaken,
      refunded,
      depositsKept: depositsTaken - refunded,
      balanceCollected,
      balanceDue,
      takings: depositsTaken - refunded + balanceCollected,
    },
    visits: {
      done,
      noShow,
      noShowRate: done + noShow ? noShow / (done + noShow) : null,
      unmarked: active.filter((b) => b.status === "confirmed" && b.date < today).length,
    },
    plans: [...plans.values()].sort((a, b) => b.quantity - a.quantity),
    photoshoots: [...photoshoots.values()].sort((a, b) => b.count - a.count),
    languages: sortByCount([...languages].map(([locale, tally]) => ({ locale, ...tally }))),
    countries: sortByCount([...countries].map(([country, tally]) => ({ country, ...tally }))),
    sources: {
      web: active.filter((b) => b.source !== "admin").length,
      admin: active.filter((b) => b.source === "admin").length,
    },
  };
}
