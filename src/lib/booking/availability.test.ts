import { describe, expect, it } from "vitest";

import { getDayAvailability, getMonthAvailability, mockBookedGuests } from "./availability";
import { slotTimes, tokyoToday } from "./time";

const nineAmTokyo = new Date("2026-12-01T00:00:00Z");
const none = () => 0;

describe("time helpers", () => {
  it("uses the Tokyo calendar day", () => {
    expect(tokyoToday(new Date("2026-11-30T16:00:00Z"))).toBe("2026-12-01");
    expect(tokyoToday(new Date("2026-11-30T14:59:00Z"))).toBe("2026-11-30");
  });

  it("offers a slot every 30 minutes from 09:00 to 16:00", () => {
    const times = slotTimes();
    expect(times[0]).toBe("09:00");
    expect(times.at(-1)).toBe("16:00");
    expect(times).toHaveLength(15);
  });
});

describe("getDayAvailability", () => {
  it("closes today's slots that start within the two-hour lead time", () => {
    const day = getDayAvailability({ date: "2026-12-01", guests: 1, now: nineAmTokyo, booked: none });
    const byTime = Object.fromEntries(day.slots.map((s) => [s.time, s]));
    expect(byTime["10:30"]).toMatchObject({ available: false, reason: "past" });
    expect(byTime["11:00"]).toMatchObject({ available: true, remaining: 8 });
  });

  it("uses the capacity the shop set for a day or a single slot", () => {
    const capacity = (_date: string, time: string) => (time === "13:00" ? 0 : time === "14:00" ? 3 : 8);
    const day = getDayAvailability({ date: "2026-12-02", guests: 4, now: nineAmTokyo, booked: none, capacity });
    const byTime = Object.fromEntries(day.slots.map((s) => [s.time, s]));
    expect(byTime["13:00"]).toMatchObject({ available: false, reason: "closed", remaining: 0 });
    expect(byTime["14:00"]).toMatchObject({ available: false, reason: "full", remaining: 3 });
    expect(byTime["15:00"]).toMatchObject({ available: true, remaining: 8 });
  });

  it("closes a day whose every slot has no capacity", () => {
    const day = getDayAvailability({ date: "2026-12-02", guests: 1, now: nineAmTokyo, booked: none, capacity: () => 0 });
    expect(day).toMatchObject({ status: "closed", slots: [] });
  });

  it("needs enough remaining places for the whole group", () => {
    const booked = (_date: string, time: string) => (time === "13:00" ? 6 : 0);
    const day = getDayAvailability({ date: "2026-12-02", guests: 3, now: nineAmTokyo, booked });
    const slot = day.slots.find((s) => s.time === "13:00");
    expect(slot).toMatchObject({ remaining: 2, available: false, reason: "full" });
  });

  it.each([
    ["2026-11-30", "past"],
    ["2026-12-31", "closed"],
    ["2027-01-31", "out-of-range"],
  ])("marks %s as %s with no slots", (date, status) => {
    const day = getDayAvailability({ date, guests: 1, now: nineAmTokyo, booked: none });
    expect(day.status).toBe(status);
    expect(day.slots).toEqual([]);
  });

  it("reports a fully booked day as full", () => {
    const day = getDayAvailability({ date: "2026-12-02", guests: 1, now: nineAmTokyo, booked: () => 8 });
    expect(day.status).toBe("full");
  });

  it("reports a day with three or fewer open slots as limited", () => {
    const booked = (_date: string, time: string) => (["09:00", "09:30", "10:00"].includes(time) ? 0 : 8);
    const day = getDayAvailability({ date: "2026-12-02", guests: 1, now: nineAmTokyo, booked });
    expect(day.status).toBe("limited");
  });
});

describe("getMonthAvailability", () => {
  it("lists every day of the month with its status", () => {
    const days = getMonthAvailability({ month: "2026-12", guests: 2, now: nineAmTokyo, booked: none });
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ date: "2026-12-01", status: "available" });
    expect(days[30]).toEqual({ date: "2026-12-31", status: "closed" });
  });
});

describe("mockBookedGuests", () => {
  it("is repeatable and stays within capacity", () => {
    for (const time of slotTimes()) {
      const value = mockBookedGuests("2026-12-05", time);
      expect(value).toBe(mockBookedGuests("2026-12-05", time));
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(8);
    }
  });
});
