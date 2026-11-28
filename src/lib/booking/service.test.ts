import { beforeEach, describe, expect, it } from "vitest";

import { createBookingService, toPublicBooking, type BookingService } from "./service";
import { createSqlBookingStore } from "./sql-store";
import { createBookingStore, type BookingStore } from "./store";
import { createTestDatabase } from "./test-database";
import type { BookingRequest } from "./types";

const nineAmTokyo = new Date("2026-12-01T00:00:00Z");
const minutesLater = (m: number) => new Date(nineAmTokyo.getTime() + m * 60_000);

function request(overrides: Partial<BookingRequest> = {}): BookingRequest {
  return {
    items: [{ planId: "standard", quantity: 2 }],
    photoshootId: null,
    date: "2026-12-02",
    time: "13:00",
    contact: { name: "Mai Tran", email: "mai@example.com", phone: "+81 90 0000 0000", notes: "" },
    ...overrides,
  };
}

const lace = (quantity: number) => ({ items: [{ planId: "lace", quantity }] });

/** Each backend opens stores on one shared set of data, like several Worker instances on one database. */
const backends: [string, () => () => BookingStore][] = [
  [
    "in memory",
    () => {
      const store = createBookingStore();
      return () => store;
    },
  ],
  [
    "SQL (D1)",
    () => {
      const db = createTestDatabase();
      return () => createSqlBookingStore(db);
    },
  ],
];

describe.each(backends)("booking service, %s", (_name, makeBackend) => {
  let open: () => BookingStore;
  let service: BookingService;

  beforeEach(() => {
    open = makeBackend();
    service = createBookingService(open(), { baseline: () => 0 });
  });

  it("creates a pending booking that holds the slot for 15 minutes", async () => {
    const booking = await service.createBooking(request(), nineAmTokyo);
    expect(booking.status).toBe("pending");
    expect(booking.reference).toMatch(/^SK-[A-Z0-9]{6}$/);
    expect(booking.quote.deposit).toBe(3600);
    expect(booking.holdExpiresAt).toBe(minutesLater(15).toISOString());
  });

  it("finds a booking from another instance on the same database", async () => {
    const booking = await service.createBooking(request(), nineAmTokyo);
    const other = createBookingService(open(), { baseline: () => 0 });
    expect(await other.getBooking(booking.id)).toEqual(booking);
    expect((await other.confirmBooking(booking.id, { provider: "demo", reference: "d1", amount: 3600, currency: "JPY" }, minutesLater(2))).status).toBe(
      "confirmed",
    );
  });

  it.each([
    ["a slot inside the lead time", { date: "2026-12-01", time: "10:00" }, "slot_unavailable"],
    ["a closed day", { date: "2026-12-31", time: "13:00" }, "slot_unavailable"],
    ["a time that is not a slot", { time: "13:15" }, "slot_unavailable"],
  ])("rejects %s", async (_label, overrides, code) => {
    await expect(service.createBooking(request(overrides), nineAmTokyo)).rejects.toMatchObject({ code });
  });

  it("refuses a group that no longer fits in the slot", async () => {
    await service.createBooking(request(lace(6)), nineAmTokyo);
    await expect(service.createBooking(request(lace(3)), nineAmTokyo)).rejects.toMatchObject({ code: "slot_full" });
  });

  it("never overfills a slot when guests book at the same moment", async () => {
    const results = await Promise.allSettled([6, 6, 6].map((q) => service.createBooking(request(lace(q)), nineAmTokyo)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) if (r.status === "rejected") expect(r.reason).toMatchObject({ code: "slot_full" });
    const day = await service.dayAvailability("2026-12-02", 1, nineAmTokyo);
    expect(day.slots.find((s) => s.time === "13:00")?.remaining).toBe(2);
  });

  it("frees the places of an expired hold", async () => {
    await service.createBooking(request(lace(6)), nineAmTokyo);
    const later = await service.createBooking(request(lace(3)), minutesLater(16));
    expect(later.status).toBe("pending");
  });

  it("only rents yukata from June to September", async () => {
    await expect(service.createBooking(request({ items: [{ planId: "yukata", quantity: 1 }] }), nineAmTokyo)).rejects.toMatchObject({
      code: "out_of_season",
    });
    const summer = new Date("2027-06-30T00:00:00Z");
    const booking = await service.createBooking(request({ items: [{ planId: "yukata", quantity: 1 }], date: "2027-07-02" }), summer);
    expect(booking.status).toBe("pending");
  });

  it("counts held places in the availability it reports", async () => {
    await service.createBooking(request(lace(5)), nineAmTokyo);
    const day = await service.dayAvailability("2026-12-02", 1, nineAmTokyo);
    expect(day.slots.find((s) => s.time === "13:00")?.remaining).toBe(3);
    const month = await service.monthAvailability("2026-12", 4, nineAmTokyo);
    expect(month.find((d) => d.date === "2026-12-02")?.status).toBe("available");
  });

  describe("holdForPayment", () => {
    it("keeps an active hold as it is", async () => {
      const booking = await service.createBooking(request(), nineAmTokyo);
      expect((await service.holdForPayment(booking.id, minutesLater(5))).holdExpiresAt).toBe(booking.holdExpiresAt);
    });

    it("renews an expired hold while the slot still has room", async () => {
      const booking = await service.createBooking(request(), nineAmTokyo);
      const renewed = await service.holdForPayment(booking.id, minutesLater(20));
      expect(renewed.holdExpiresAt).toBe(minutesLater(35).toISOString());
      expect((await service.getBooking(booking.id)).holdExpiresAt).toBe(minutesLater(35).toISOString());
    });

    it("refuses when the expired hold lost its places", async () => {
      const booking = await service.createBooking(request(lace(3)), nineAmTokyo);
      await service.createBooking(request(lace(6)), minutesLater(16));
      await expect(service.holdForPayment(booking.id, minutesLater(17))).rejects.toMatchObject({ code: "hold_expired" });
    });
  });

  it("remembers the language the guest booked in, for later messages", async () => {
    expect((await service.createBooking(request({ locale: "ja" }), nineAmTokyo)).locale).toBe("ja");
    expect((await service.createBooking(request(), nineAmTokyo)).locale).toBe("en");
  });

  it("hides contact details and staff data in the public view", async () => {
    const booking = await service.createBooking(request(), nineAmTokyo);
    const visible = toPublicBooking({ ...booking, internalNotes: "VIP, allergic to wool", status: "checked_in" });
    expect(visible.contact).toEqual({ name: "Mai Tran", email: "ma•••@example.com" });
    expect(visible.status).toBe("confirmed");
    expect(JSON.stringify(visible)).not.toContain("+81 90");
    expect(JSON.stringify(visible)).not.toContain("VIP");
    expect(toPublicBooking({ ...booking, status: "cancelled" }).status).toBe("cancelled");
  });

  describe("capacity set by the shop", () => {
    const withCapacity = (defaultCapacity: number | null, rules: [string, number][]) => {
      const store = open();
      return createBookingService(
        { ...store, capacity: async () => ({ defaultCapacity, rules: new Map(rules) }) },
        { baseline: () => 0 },
      );
    };

    it("uses the shop's default capacity", async () => {
      const shop = withCapacity(3, []);
      await expect(shop.createBooking(request(lace(4)), nineAmTokyo)).rejects.toMatchObject({ code: "slot_full" });
      expect((await shop.createBooking(request(lace(3)), nineAmTokyo)).status).toBe("pending");
    });

    it("lets a slot rule win over a day rule", async () => {
      const shop = withCapacity(8, [
        ["2026-12-02 *", 4],
        ["2026-12-02 14:00", 6],
      ]);
      await expect(shop.createBooking(request(lace(5)), nineAmTokyo)).rejects.toMatchObject({ code: "slot_full" });
      expect((await shop.createBooking(request({ ...lace(5), time: "14:00" }), nineAmTokyo)).status).toBe("pending");
      const day = await shop.dayAvailability("2026-12-02", 1, nineAmTokyo);
      expect(day.slots.find((x) => x.time === "13:00")?.remaining).toBe(4);
    });

    it("refuses a day the shop closed", async () => {
      const shop = withCapacity(8, [["2026-12-02 *", 0]]);
      await expect(shop.createBooking(request(), nineAmTokyo)).rejects.toMatchObject({ code: "slot_unavailable" });
      const month = await shop.monthAvailability("2026-12", 1, nineAmTokyo);
      expect(month.find((d) => d.date === "2026-12-02")?.status).toBe("closed");
    });
  });

  describe("reschedule", () => {
    const confirmed = async (overrides: Partial<BookingRequest> = {}, now = nineAmTokyo) => {
      const booking = await service.createBooking(request(overrides), now);
      const deposit = booking.quote.deposit;
      return service.confirmBooking(booking.id, { provider: "stripe", reference: `pi_${booking.id}`, amount: deposit, currency: "JPY" }, now);
    };

    it("moves a paid booking to a time with room and frees its old places", async () => {
      const booking = await confirmed();
      const moved = await service.reschedule(booking.id, { date: "2026-12-03", time: "10:00" }, minutesLater(10));
      expect(moved).toMatchObject({ id: booking.id, date: "2026-12-03", time: "10:00", status: "confirmed" });
      expect(await service.getBooking(booking.id)).toMatchObject({ date: "2026-12-03", time: "10:00" });
      const day = await service.dayAvailability("2026-12-02", 1, minutesLater(10));
      expect(day.slots.find((s) => s.time === "13:00")?.remaining).toBe(8);
    });

    it("follows the rules of a new booking", async () => {
      const booking = await confirmed();
      await service.createBooking(request({ ...lace(6), date: "2026-12-03", time: "10:00" }), nineAmTokyo);
      await service.createBooking(request({ ...lace(1), date: "2026-12-03", time: "10:00" }), nineAmTokyo);
      const move = (date: string, time: string) => service.reschedule(booking.id, { date, time }, minutesLater(10));
      await expect(move("2026-12-03", "10:00")).rejects.toMatchObject({ code: "slot_full" });
      await expect(move("2026-12-01", "10:00")).rejects.toMatchObject({ code: "slot_unavailable" });
      await expect(move("2026-12-31", "10:00")).rejects.toMatchObject({ code: "slot_unavailable" });
      await expect(move("2026-12-03", "10:15")).rejects.toMatchObject({ code: "slot_unavailable" });
      await expect(move("2026-12-02", "13:00")).rejects.toMatchObject({ code: "same_time" });
    });

    it("keeps yukata in its season", async () => {
      const summer = new Date("2027-08-01T00:00:00Z");
      const booking = await confirmed({ items: [{ planId: "yukata", quantity: 1 }], date: "2027-09-20" }, summer);
      await expect(service.reschedule(booking.id, { date: "2027-09-30", time: "10:00" }, summer)).resolves.toMatchObject({
        date: "2027-09-30",
      });
      await expect(service.reschedule(booking.id, { date: "2027-09-29", time: "10:00" }, summer)).resolves.toBeTruthy();
      const october = new Date("2027-09-15T00:00:00Z");
      await expect(service.reschedule(booking.id, { date: "2027-10-02", time: "10:00" }, october)).rejects.toMatchObject({
        code: "out_of_season",
      });
    });

    it("only moves confirmed bookings", async () => {
      const pending = await service.createBooking(request(), nineAmTokyo);
      await expect(service.reschedule(pending.id, { date: "2026-12-03", time: "10:00" }, minutesLater(5))).rejects.toMatchObject({
        code: "change_closed",
      });
    });
  });

  describe("confirmBooking", () => {
    const payment = (amount: number, reference = "pi_123") => ({
      provider: "stripe" as const,
      reference,
      amount,
      currency: "JPY" as const,
    });

    it("confirms a booking once the full deposit is paid", async () => {
      const booking = await service.createBooking(request(), nineAmTokyo);
      const confirmed = await service.confirmBooking(booking.id, payment(3600), minutesLater(3));
      expect(confirmed.status).toBe("confirmed");
      expect(confirmed.payment).toMatchObject({ provider: "stripe", reference: "pi_123", amount: 3600 });
      expect(confirmed.payment?.paidAt).toBe(minutesLater(3).toISOString());
      expect(await service.getBooking(booking.id)).toEqual(confirmed);
    });

    it("rejects a payment that does not match the deposit", async () => {
      const booking = await service.createBooking(request(), nineAmTokyo);
      await expect(service.confirmBooking(booking.id, payment(100), minutesLater(3))).rejects.toMatchObject({
        code: "amount_mismatch",
      });
    });

    it("treats a repeated confirmation with the same payment as success", async () => {
      const booking = await service.createBooking(request(), nineAmTokyo);
      await service.confirmBooking(booking.id, payment(3600), minutesLater(3));
      expect((await service.confirmBooking(booking.id, payment(3600), minutesLater(4))).status).toBe("confirmed");
      await expect(service.confirmBooking(booking.id, payment(3600, "pi_other"), minutesLater(4))).rejects.toMatchObject({
        code: "already_paid",
      });
    });

    it("still confirms a late payment when the slot has room", async () => {
      const booking = await service.createBooking(request(), nineAmTokyo);
      expect((await service.confirmBooking(booking.id, payment(3600), minutesLater(20))).status).toBe("confirmed");
    });

    it("reports a late payment whose slot was taken meanwhile", async () => {
      const booking = await service.createBooking(request(lace(3)), nineAmTokyo);
      await service.createBooking(request(lace(6)), minutesLater(16));
      await expect(service.confirmBooking(booking.id, payment(8100), minutesLater(18))).rejects.toMatchObject({
        code: "slot_taken",
      });
    });

    it("rejects an unknown booking", async () => {
      await expect(service.confirmBooking(crypto.randomUUID(), payment(3600), nineAmTokyo)).rejects.toMatchObject({
        code: "not_found",
      });
    });
  });
});
