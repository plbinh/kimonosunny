import { beforeEach, describe, expect, it } from "vitest";

import { createAdminService, type AdminUser } from "@/lib/admin/service";

import type { Refunder } from "./cancellation";
import { createManageService, issueManageToken, type ManageService } from "./manage";
import { createBookingService } from "./service";
import { createSqlBookingStore, type SqlDatabase } from "./sql-store";
import { createTestDatabase } from "./test-database";
import type { BookingRequest } from "./types";

const nineAmTokyo = new Date("2026-12-01T00:00:00Z");
const later = (minutes: number) => new Date(nineAmTokyo.getTime() + minutes * 60_000);
const owner: AdminUser = { email: "owner@example.com", role: "owner" };

function request(overrides: Partial<BookingRequest> = {}): BookingRequest {
  return {
    items: [{ planId: "standard", quantity: 2 }],
    photoshootId: null,
    date: "2026-12-10",
    time: "13:00",
    contact: { name: "Mai Tran", email: "mai@example.com", phone: "+82 10 1234 5678", notes: "" },
    locale: "ko",
    ...overrides,
  };
}

describe("guest self-service link", () => {
  let db: SqlDatabase;
  let refunds: Parameters<Refunder>[];
  let refunder: Refunder;
  let manage: ManageService;
  const bookings = () => createBookingService(createSqlBookingStore(db), { baseline: () => 0 });

  const paidBooking = async (overrides: Partial<BookingRequest> = {}) => {
    const booking = await bookings().createBooking(request(overrides), nineAmTokyo);
    return bookings().confirmBooking(
      booking.id,
      { provider: "stripe", reference: `pi_${booking.reference}`, amount: booking.quote.deposit, currency: "JPY" },
      later(2),
    );
  };

  const auditOf = async (id: string) =>
    (
      await db
        .prepare("SELECT actor, action, detail FROM audit_log WHERE booking_id = ? ORDER BY id")
        .bind(id)
        .all<{ actor: string; action: string; detail: string }>()
    ).results.map((r) => ({ ...r, detail: JSON.parse(r.detail) }));

  beforeEach(() => {
    db = createTestDatabase();
    refunds = [];
    refunder = async (...args) => {
      refunds.push(args);
      return { reference: `re_${args[0].reference}` };
    };
    manage = createManageService(db, { bookings: bookings(), refund: (...args) => refunder(...args) });
  });

  it("opens a booking from its emailed link, and only from it", async () => {
    const booking = await paidBooking();
    const token = await issueManageToken(db, booking.id, later(3));
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const view = await manage.view(token, later(5));
    expect(view).toMatchObject({
      booking: { reference: booking.reference, status: "confirmed", contact: { name: "Mai Tran", email: "ma•••@example.com" } },
      canCancel: true,
      canChange: true,
      refundIfCancelled: booking.quote.deposit,
      freeUntil: "2026-12-07",
      refunded: null,
    });
    expect(JSON.stringify(view)).not.toContain("+82");

    await expect(manage.view("not-a-real-token", later(5))).rejects.toMatchObject({ code: "link_invalid" });
    const stored = await db.prepare("SELECT token_hash FROM manage_tokens").bind().all<{ token_hash: string }>();
    expect(stored.results).toHaveLength(1);
    expect(stored.results[0].token_hash).not.toContain(token);
  });

  it("keeps older links working when a new one is sent", async () => {
    const booking = await paidBooking();
    const first = await issueManageToken(db, booking.id, later(3));
    const second = await issueManageToken(db, booking.id, later(4));
    expect(first).not.toBe(second);
    expect((await manage.view(first, later(5))).booking.id).toBe(booking.id);
    expect((await manage.view(second, later(5))).booking.id).toBe(booking.id);
  });

  it("cancels with the whole deposit back up to 3 days before the visit, and frees the places", async () => {
    const booking = await paidBooking();
    const token = await issueManageToken(db, booking.id, later(3));

    const result = await manage.cancel(token, later(10));
    expect(result.refund).toEqual({ amount: booking.quote.deposit, status: "sent" });
    expect(result.booking).toMatchObject({ status: "cancelled", refund: { amount: booking.quote.deposit, reference: `re_${booking.payment!.reference}` } });
    expect(refunds).toHaveLength(1);
    expect(refunds[0][1]).toBe(booking.quote.deposit);
    expect((await bookings().dayAvailability("2026-12-10", 1, later(10))).slots.find((s) => s.time === "13:00")?.remaining).toBe(8);
    expect((await auditOf(booking.id)).map((e) => [e.actor, e.action])).toEqual([
      ["guest", "cancel"],
      ["guest", "refund"],
    ]);

    expect(await manage.view(token, later(11))).toMatchObject({
      booking: { status: "cancelled" },
      canCancel: false,
      canChange: false,
      refunded: booking.quote.deposit,
    });
    await expect(manage.cancel(token, later(12))).rejects.toMatchObject({ code: "cancel_closed" });
    expect(refunds).toHaveLength(1);
  });

  it("keeps the deposit within 3 days of the visit, when the time can no longer be changed online", async () => {
    const booking = await paidBooking({ date: "2026-12-03" });
    const token = await issueManageToken(db, booking.id, later(3));

    expect(await manage.view(token, later(5))).toMatchObject({ canCancel: true, canChange: false, refundIfCancelled: 0 });
    await expect(manage.reschedule(token, { date: "2026-12-20", time: "10:00" }, later(5))).rejects.toMatchObject({
      code: "change_closed",
    });

    const result = await manage.cancel(token, later(5));
    expect(result.refund).toEqual({ amount: 0, status: "none" });
    expect(refunds).toHaveLength(0);
  });

  it("cannot cancel once the visit has started", async () => {
    const booking = await paidBooking({ date: "2026-12-01", time: "11:00" });
    const token = await issueManageToken(db, booking.id, later(3));
    expect((await manage.view(token, later(150))).canCancel).toBe(false);
    await expect(manage.cancel(token, later(150))).rejects.toMatchObject({ code: "cancel_closed" });
  });

  it("still cancels when the refund fails, and says so", async () => {
    const booking = await paidBooking();
    const token = await issueManageToken(db, booking.id, later(3));
    refunder = async () => {
      throw new Error("Stripe is down");
    };

    const result = await manage.cancel(token, later(10));
    expect(result.refund).toEqual({ amount: booking.quote.deposit, status: "failed" });
    expect(result.booking.status).toBe("cancelled");
    expect(result.booking.refund).toEqual({ amount: booking.quote.deposit });
    expect((await auditOf(booking.id)).map((e) => e.action)).toEqual(["cancel", "refund_failed"]);
  });

  it("leaves a deposit taken at the shop for the shop to hand back", async () => {
    const admin = createAdminService(db, { refund: refunder });
    const booking = await admin.createBooking(owner, { ...request(), deposit: { amount: 3000, method: "cash" } }, later(1));
    const token = await issueManageToken(db, booking.id, later(3));

    const result = await manage.cancel(token, later(10));
    expect(result.refund).toEqual({ amount: 3000, status: "manual" });
    expect(result.booking.refund).toEqual({ amount: 3000 });
    expect(refunds).toHaveLength(0);
  });

  it("moves the booking to another time with room, and sends a new reminder", async () => {
    const booking = await paidBooking();
    await db.prepare("UPDATE bookings SET reminder_sent_at = ? WHERE id = ?").bind(later(4).toISOString(), booking.id).run();
    const token = await issueManageToken(db, booking.id, later(3));

    const result = await manage.reschedule(token, { date: "2026-12-12", time: "10:30" }, later(10));
    expect(result.from).toEqual({ date: "2026-12-10", time: "13:00" });
    expect(result.booking).toMatchObject({ date: "2026-12-12", time: "10:30", status: "confirmed" });
    expect(result.booking.reminderSentAt).toBeUndefined();
    expect(await auditOf(booking.id)).toEqual([
      { actor: "guest", action: "reschedule", detail: { from: "2026-12-10 13:00", to: "2026-12-12 10:30" } },
    ]);
    expect((await manage.view(token, later(11))).freeUntil).toBe("2026-12-09");
  });

  it("does not move into a full slot", async () => {
    const booking = await paidBooking();
    await paidBooking({ items: [{ planId: "lace", quantity: 6 }], date: "2026-12-12", time: "10:30" });
    await paidBooking({ items: [{ planId: "lace", quantity: 1 }], date: "2026-12-12", time: "10:30" });
    const token = await issueManageToken(db, booking.id, later(3));
    await expect(manage.reschedule(token, { date: "2026-12-12", time: "10:30" }, later(10))).rejects.toMatchObject({
      code: "slot_full",
    });
  });
});
