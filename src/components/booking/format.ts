import { localeSettings, type Locale } from "@/i18n/config";

const asUtc = (date: string) => new Date(`${date}T00:00:00Z`);

const format = (date: string, locale: Locale, options: Intl.DateTimeFormatOptions) =>
  asUtc(date).toLocaleDateString(localeSettings[locale].intl, { ...options, timeZone: "UTC" });

export function formatDateLong(date: string, locale: Locale) {
  return format(date, locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function formatDateShort(date: string, locale: Locale) {
  return format(date, locale, { weekday: "short", day: "numeric", month: "short" });
}

export function formatMonth(month: string, locale: Locale) {
  return format(`${month}-01`, locale, { month: "long", year: "numeric" });
}

/** Short weekday names, Monday first. 2024-01-01 was a Monday. */
export function weekdayLabels(locale: Locale) {
  return Array.from({ length: 7 }, (_, i) => format(`2024-01-0${i + 1}`, locale, { weekday: "short" }));
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function mondayIndex(date: string) {
  return (asUtc(date).getUTCDay() + 6) % 7;
}

export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
