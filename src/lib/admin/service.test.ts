import { beforeEach, describe, expect, it, vi } from "vitest";

import { createBookingService } from "@/lib/booking/service";
import { createSqlBookingStore, type SqlDatabase } from "@/lib/booking/sql-store";
import { createTestDatabase } from "@/lib/booking/test-database";
import type { BookingRequest } from "@/lib/booking/types";
import { handlePaymentEvent } from "@/lib/payments/webhooks";

import { createAdminService, type AdminService, type AdminUser, type Refunder } from "./service";

const owner: AdminUser = { email: "owner@example.com", role: "owner" };
const staff: AdminUser = { email: "staff@example.com", role: "staff" };

const nineAmTokyo = new Date("2026-12-01T00:00:00Z");
const later = (minutes: number) => new Date(nineAmTokyo.getTime() + minutes * 60_000);

function request(overrides: Partial<BookingRequest> = {}): BookingRequest {
  return {
    items: [{ planId: "standard", quantity: 2 }],
    photoshootId: null,
    date: "2026-12-10",
    time: "13:00",
    contact: { name: "Mai Tran", email: "mai@example.com", phone: "+81 90 0000 0000", notes: "Long hair" },
    locale: "ja",
    ...overrides,
  };
}

describe("admin service", () => {
  let db: SqlDatabase;
  let refunds: Parameters<Refunder>[];
  let refunder: Refunder;
  let admin: AdminService;
  const web = () => createBookingService(createSqlBookingStore(db), { baseline: () => 0 });

  /** A booking the guest paid online. */
  const paidBooking = async (overrides: Partial<BookingRequest> = {}) => {
    const booking = await web().createBooking(request(overrides), nineAmTokyo);
    return web().confirmBooking(
      booking.id,
      { provider: "stripe", reference: `pi_${booking.reference}`, amount: booking.quote.deposit, currency: "JPY" },
      later(2),
    );
  };

  beforeEach(() => {
    db = createTestDatabase();
    refunds = [];
    refunder = async (...args) => {
      refunds.push(args);
      return { reference: `re_${args[0].reference}` };
    };
    admin = createAdminService(db, { refund: (...args) => refunder(...args) });
  });

  describe("day view", () => {
    it("lists the day's bookings by time, without holds that expired", async () => {
      const late = await paidBooking({ time: "15:00" });
      const early = await paidBooking({ time: "10:00" });
      await web().createBooking(request({ time: "11:00" }), nineAmTokyo);
      await paidBooking({ date: "2026-12-11" });

      const day = await admin.day("2026-12-10", later(30));
      expect(day.bookings.map((b) => b.id)).toEqual([early.id, late.id]);
      expect(day.bookings[0].contact.phone).toBe("+81 90 0000 0000");
      expect(day.slots.find((s) => s.time === "10:00")).toEqual({ time: "10:00", capacity: 8, held: 2 });
    });

    it("finds bookings by reference, name, email or phone", async () => {
      const booking = await paidBooking();
      await paidBooking({ contact: { name: "Kim Minji", email: "minji@example.com", phone: "+82 10 1234 5678", notes: "" } });
      expect((await admin.search(booking.reference)).map((b) => b.id)).toEqual([booking.id]);
      expect((await admin.search(booking.reference.toLowerCase())).map((b) => b.id)).toEqual([booking.id]);
      expect((await admin.search("minji")).map((b) => b.contact.name)).toEqual(["Kim Minji"]);
      expect((await admin.search("1234 5678")).map((b) => b.contact.name)).toEqual(["Kim Minji"]);
      expect(await admin.search("100%")).toEqual([]);
    });

    it("sums each day of a month against its capacity", async () => {
      await paidBooking();
      await paidBooking({ items: [{ planId: "lace", quantity: 3 }], time: "14:00" });
      await admin.setCapacity(owner, { date: "2026-12-24", time: "*", capacity: 0, note: "Closed" }, nineAmTokyo);

      const month = await admin.month("2026-12", later(30));
      expect(month.find((d) => d.date === "2026-12-10")).toEqual({
        date: "2026-12-10",
        bookings: 2,
        guests: 5,
        capacity: 8 * 15,
        closed: false,
      });
      expect(month.find((d) => d.date === "2026-12-24")).toMatchObject({ capacity: 0, closed: true });
    });
  });

  describe("at the counter", () => {
    it("checks a guest in, then completes the visit with the balance paid", async () => {
      const booking = await paidBooking();
      expect((await admin.checkIn(staff, booking.id, later(60))).status).toBe("checked_in");
      const done = await admin.complete(staff, booking.id, { amount: 8400, method: "cash" }, later(180));
      expect(done).toMatchObject({
        status: "completed",
        checkedInAt: later(60).toISOString(),
        completedAt: later(180).toISOString(),
        balancePaid: { amount: 8400, method: "cash" },
      });
    });

    it("refuses a step that does not follow from the booking's state", async () => {
      const booking = await paidBooking();
      await admin.markNoShow(staff, booking.id, later(60));
      await expect(admin.checkIn(staff, booking.id, later(61))).rejects.toMatchObject({ code: "invalid_state" });
      const reopened = await admin.reopen(staff, booking.id, later(62));
      expect(reopened.status).toBe("confirmed");
      expect(reopened.noShowAt).toBeUndefined();
    });

    it("keeps staff notes apart from the guest's notes", async () => {
      const booking = await paidBooking();
      const noted = await admin.updateNotes(staff, booking.id, "Prefers pink", later(5));
      expect(noted.internalNotes).toBe("Prefers pink");
      expect(noted.contact.notes).toBe("Long hair");
    });

    it("records who did what", async () => {
      const booking = await paidBooking();
      await admin.checkIn(staff, booking.id, later(60));
      await admin.updateNotes(owner, booking.id, "VIP", later(61));
      const { log } = await admin.booking(booking.id);
      expect(log.map((e) => [e.actor, e.action])).toEqual([
        ["staff@example.com", "check_in"],
        ["owner@example.com", "notes"],
      ]);
    });
  });

  describe("reschedule", () => {
    it("moves a booking to a slot with room", async () => {
      const booking = await paidBooking();
      const moved = await admin.reschedule(staff, booking.id, { date: "2026-12-11", time: "10:30" }, later(5));
      expect(moved).toMatchObject({ date: "2026-12-11", time: "10:30", status: "confirmed" });
      expect((await admin.day("2026-12-10", later(5))).bookings).toEqual([]);
    });

    it("refuses a slot that is full or not a slot", async () => {
      const booking = await paidBooking();
      await admin.setCapacity(owner, { date: "2026-12-11", time: "10:30", capacity: 3, note: "" }, nineAmTokyo);
      await paidBooking({ items: [{ planId: "lace", quantity: 2 }], date: "2026-12-11", time: "10:30" });
      await expect(admin.reschedule(staff, booking.id, { date: "2026-12-11", time: "10:30" }, later(5))).rejects.toMatchObject({
        code: "slot_full",
      });
      await expect(admin.reschedule(staff, booking.id, { date: "2026-12-11", time: "10:15" }, later(5))).rejects.toMatchObject({
        code: "invalid_input",
      });
    });

    it("can move a booking within its own slot's places", async () => {
      await admin.setCapacity(owner, { date: "2026-12-10", time: "13:00", capacity: 2, note: "" }, nineAmTokyo);
      const booking = await paidBooking();
      const moved = await admin.reschedule(staff, booking.id, { date: "2026-12-10", time: "13:00" }, later(5));
      expect(moved.time).toBe("13:00");
    });
  });

  describe("cancel", () => {
    it("is for the owner only", async () => {
      const booking = await paidBooking();
      await expect(admin.cancel(staff, booking.id, { reason: "Asked", refund: "policy" }, later(5))).rejects.toMatchObject({
        code: "forbidden",
      });
    });

    it("refunds the whole deposit up to 3 days before the visit, and frees the places", async () => {
      const booking = await paidBooking();
      const cancelled = await admin.cancel(owner, booking.id, { reason: "Asked by guest", refund: "policy" }, later(5));
      expect(cancelled).toMatchObject({
        status: "cancelled",
        cancelReason: "Asked by guest",
        refund: { amount: 3600, reference: `re_pi_${booking.reference}` },
      });
      expect(refunds).toHaveLength(1);
      expect(refunds[0][1]).toBe(3600);
      const day = await createBookingService(createSqlBookingStore(db)).dayAvailability("2026-12-10", 1, later(5));
      expect(day.slots.find((s) => s.time === "13:00")?.remaining).toBe(8);
    });

    it("keeps the deposit when cancelled within 3 days, unless the owner refunds it", async () => {
      const booking = await paidBooking({ date: "2026-12-03" });
      const kept = await admin.cancel(owner, booking.id, { reason: "Late", refund: "policy" }, later(5));
      expect(kept.refund).toEqual({ amount: 0 });
      expect(refunds).toHaveLength(0);

      const other = await paidBooking({ date: "2026-12-03", time: "14:00" });
      const refunded = await admin.cancel(owner, other.id, { reason: "Typhoon", refund: "full" }, later(5));
      expect(refunded.refund?.amount).toBe(3600);
    });

    it("cancels even when the refund fails, and says it must be refunded by hand", async () => {
      refunder = vi.fn(async () => {
        throw new Error("Stripe is down");
      });
      const booking = await paidBooking();
      await expect(admin.cancel(owner, booking.id, { reason: "Asked", refund: "full" }, later(5))).rejects.toMatchObject({
        code: "refund_failed",
      });
      const stored = (await admin.booking(booking.id)).booking;
      expect(stored).toMatchObject({ status: "cancelled", refund: { amount: 3600 } });
      expect(stored.refund?.reference).toBeUndefined();
    });
  });

  describe("bookings made by staff", () => {
    it("creates a confirmed booking with a deposit taken at the shop", async () => {
      const booking = await admin.createBooking(
        staff,
        { ...request({ date: "2026-12-01", time: "09:30" }), deposit: { amount: 3600, method: "cash" } },
        nineAmTokyo,
      );
      expect(booking).toMatchObject({
        status: "confirmed",
        source: "admin",
        payment: { provider: "manual", amount: 3600, currency: "JPY" },
      });
      expect((await admin.booking(booking.id)).log.map((e) => e.action)).toEqual(["create"]);
    });

    it("still respects the slot's capacity", async () => {
      await admin.setCapacity(owner, { date: "2026-12-10", time: "13:00", capacity: 3, note: "" }, nineAmTokyo);
      await paidBooking();
      await expect(admin.createBooking(staff, { ...request(), deposit: null }, nineAmTokyo)).rejects.toMatchObject({
        code: "slot_full",
      });
    });
  });

  describe("capacity", () => {
    it("is changed by the owner and shown to guests booking online", async () => {
      await expect(
        admin.setCapacity(staff, { date: "2026-12-10", time: "*", capacity: 0, note: "" }, nineAmTokyo),
      ).rejects.toMatchObject({ code: "forbidden" });

      await admin.setDefaultCapacity(owner, 5, nineAmTokyo);
      await admin.setCapacity(owner, { date: "2026-12-10", time: "*", capacity: 0, note: "Staff training" }, nineAmTokyo);
      await admin.setCapacity(owner, { date: "2026-12-11", time: "13:00", capacity: 2, note: "" }, nineAmTokyo);

      const online = createBookingService(createSqlBookingStore(db));
      expect((await online.dayAvailability("2026-12-10", 1, nineAmTokyo)).status).toBe("closed");
      const day = await online.dayAvailability("2026-12-11", 1, nineAmTokyo);
      expect(day.slots.find((s) => s.time === "13:00")?.remaining).toBe(2);
      expect(day.slots.find((s) => s.time === "14:00")?.remaining).toBe(5);

      expect(await admin.capacitySettings("2026-12-01")).toEqual({
        defaultCapacity: 5,
        rules: [
          { date: "2026-12-10", time: "*", capacity: 0, note: "Staff training" },
          { date: "2026-12-11", time: "13:00", capacity: 2, note: "" },
        ],
      });

      await admin.setCapacity(owner, { date: "2026-12-10", time: "*", capacity: null, note: "" }, nineAmTokyo);
      expect((await admin.capacitySettings("2026-12-01")).rules).toHaveLength(1);
    });
  });

  describe("payment alerts", () => {
    it("lists webhook events with the ones to deal with first, until the owner marks them done", async () => {
      const booking = await paidBooking();
      const event = (id: string, reference: string) => ({
        provider: "stripe" as const,
        id,
        type: "payment_intent.succeeded",
        kind: "paid" as const,
        bookingId: booking.id,
        payment: { provider: "stripe" as const, reference, amount: booking.quote.deposit, currency: "JPY" },
      });
      await handlePaymentEvent(db, event("evt_1", booking.payment!.reference), { bookings: web() }, later(3));
      await handlePaymentEvent(db, event("evt_2", "pi_again"), { bookings: web() }, later(4));

      expect(await admin.openPaymentAlerts()).toBe(1);
      await expect(admin.paymentEvents(staff)).rejects.toMatchObject({ code: "forbidden" });
      const events = await admin.paymentEvents(owner);
      expect(events.map((e) => [e.eventId, e.outcome, e.needsAction, e.bookingReference])).toEqual([
        ["evt_2", "paid_twice", true, booking.reference],
        ["evt_1", "already_confirmed", false, booking.reference],
      ]);

      await expect(admin.resolvePaymentEvent(staff, "stripe", "evt_2", later(5))).rejects.toMatchObject({ code: "forbidden" });
      await admin.resolvePaymentEvent(owner, "stripe", "evt_2", later(5));
      expect(await admin.openPaymentAlerts()).toBe(0);
      expect((await admin.paymentEvents(owner)).find((e) => e.eventId === "evt_2")).toMatchObject({
        needsAction: true,
        resolvedBy: owner.email,
      });
      await expect(admin.resolvePaymentEvent(owner, "stripe", "evt_2", later(6))).rejects.toMatchObject({ code: "invalid_state" });
      expect((await admin.booking(booking.id)).log.map((e) => e.action)).toContain("payment_resolved");
    });
  });

  describe("reports and export", () => {
    it("are for the owner only", async () => {
      await expect(admin.report(staff, "2026-12-01", "2026-12-31", later(5))).rejects.toMatchObject({ code: "forbidden" });
      await expect(admin.bookingsBetween(staff, "2026-12-01", "2026-12-31")).rejects.toMatchObject({ code: "forbidden" });
    });

    it("cover paid and shop bookings visiting in the range, not unpaid holds", async () => {
      const paid = await paidBooking();
      await web().createBooking(request({ time: "11:00" }), nineAmTokyo);
      await paidBooking({ date: "2027-01-05" });
      const walkIn = await admin.createBooking(
        owner,
        { ...request({ time: "15:00" }), deposit: null },
        later(3),
      );

      const report = await admin.report(owner, "2026-12-01", "2026-12-31", later(5));
      expect(report.bookings).toBe(2);
      expect(report.money.depositsTaken).toBe(paid.quote.deposit);
      expect(report.sources).toEqual({ web: 1, admin: 1 });

      const rows = await admin.bookingsBetween(owner, "2026-12-01", "2026-12-31");
      expect(rows.map((b) => b.id)).toEqual([paid.id, walkIn.id]);
    });

    it("refuse a range that is not valid or longer than a year", async () => {
      await expect(admin.report(owner, "2026-12-31", "2026-12-01", later(5))).rejects.toMatchObject({ code: "invalid_input" });
      await expect(admin.report(owner, "2026-01-01", "2027-03-01", later(5))).rejects.toMatchObject({ code: "invalid_input" });
      await expect(admin.bookingsBetween(owner, "2026-12", "2026-12-31")).rejects.toMatchObject({ code: "invalid_input" });
    });
  });
});
