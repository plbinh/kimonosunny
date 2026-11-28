import { bookingConfig } from "./config";
import { daysBetween, monthDates, slotTimes, tokyoEpoch, tokyoToday, weekday } from "./time";
import type { DayAvailability, DayStatus } from "./types";

export type BookedGuests = (date: string, time: string) => number;

/** Guests a slot can take. Defaults to the built-in capacity. */
export type SlotCapacity = (date: string, time: string) => number;

const defaultCapacity: SlotCapacity = () => bookingConfig.slotCapacity;

type DayQuery = { date: string; guests: number; now: Date; booked: BookedGuests; capacity?: SlotCapacity };

function hash(input: string) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function mockBookedGuests(date: string, time: string) {
  const busy = [0, 6].includes(weekday(date)) ? 0.75 : 0.45;
  const roll = hash(`${date}|${time}`);
  if (roll > busy) return Math.floor(hash(`${time}|${date}|low`) * 3);
  return Math.min(bookingConfig.slotCapacity, Math.floor(roll * 1.4 * bookingConfig.slotCapacity));
}

function closedStatus(date: string, now: Date): DayStatus | null {
  const offset = daysBetween(tokyoToday(now), date);
  if (offset < 0) return "past";
  if (offset > bookingConfig.windowDays) return "out-of-range";
  if ((bookingConfig.closedDates as readonly string[]).includes(date.slice(5))) return "closed";
  return null;
}

export function getDayAvailability({ date, guests, now, booked, capacity = defaultCapacity }: DayQuery): DayAvailability {
  const closed = closedStatus(date, now);
  if (closed) return { date, status: closed, slots: [] };
  if (slotTimes().every((time) => capacity(date, time) <= 0)) return { date, status: "closed", slots: [] };

  const earliest = now.getTime() + bookingConfig.leadTimeMinutes * 60_000;
  const slots = slotTimes().map((time) => {
    const size = capacity(date, time);
    const remaining = Math.max(0, size - booked(date, time));
    if (size <= 0) {
      return { time, remaining: 0, available: false, reason: "closed" as const };
    }
    if (tokyoEpoch(date, time) < earliest) {
      return { time, remaining, available: false, reason: "past" as const };
    }
    if (remaining < guests) {
      return { time, remaining, available: false, reason: "full" as const };
    }
    return { time, remaining, available: true };
  });

  const open = slots.filter((s) => s.available).length;
  const status: DayStatus = open === 0 ? "full" : open <= 3 ? "limited" : "available";
  return { date, status, slots };
}

export function getMonthAvailability({
  month,
  ...rest
}: Omit<DayQuery, "date"> & { month: string }): { date: string; status: DayStatus }[] {
  return monthDates(month).map((date) => {
    const { status } = getDayAvailability({ date, ...rest });
    return { date, status };
  });
}
