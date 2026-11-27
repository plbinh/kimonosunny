import { bookingConfig } from "./config";

const TOKYO_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n: number) => String(n).padStart(2, "0");

function toDateString(utcMs: number) {
  const d = new Date(utcMs);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function parseDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function isValidDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && toDateString(parseDate(date)) === date;
}

export function tokyoToday(now: Date) {
  return toDateString(now.getTime() + TOKYO_OFFSET_MS);
}

export function addDays(date: string, days: number) {
  return toDateString(parseDate(date) + days * DAY_MS);
}

export function daysBetween(from: string, to: string) {
  return Math.round((parseDate(to) - parseDate(from)) / DAY_MS);
}

export function tokyoEpoch(date: string, time: string) {
  const [h, m] = time.split(":").map(Number);
  return parseDate(date) + (h * 60 + m) * 60_000 - TOKYO_OFFSET_MS;
}

export function monthOf(date: string) {
  return Number(date.slice(5, 7));
}

export function monthDates(month: string) {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`);
}

export function weekday(date: string) {
  return new Date(parseDate(date)).getUTCDay();
}

export function slotTimes() {
  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const times: string[] = [];
  for (let t = toMinutes(bookingConfig.firstSlot); t <= toMinutes(bookingConfig.lastSlot); t += bookingConfig.slotMinutes) {
    times.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
  }
  return times;
}
