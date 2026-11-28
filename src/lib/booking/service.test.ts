import { beforeEach, describe, expect, it } from "vitest";

import { createBookingService, toPublicBooking, type BookingService } from "./service";
import { createBookingStore } from "./store";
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

describe("booking service", () => {
  let service: BookingService;

  beforeEach(() => {
    service = createBookingService(createBookingStore(), { baseline: () => 0 });
  });

  it("creates a pending booking that holds the slot for 15 minutes", () => {
    const booking = service.createBooking(request(), nineAmTokyo);
    expect(booking.status).toBe("pending");
    expect(booking.reference).toMatch(/^SK-[A-Z0-9]{6}$/);
    expect(booking.quote.deposit).toBe(3600);
    expect(booking.holdExpiresAt).toBe(minutesLater(15).toISOString());
  });

  it.each([
    ["a slot inside the lead time", { date: "2026-12-01", time: "10:00" }, "slot_unavailable"],
    ["a closed day", { date: "2026-12-31", time: "13:00" }, "slot_unavailable"],
    ["a time that is not a slot", { time: "13:15" }, "slot_unavailable"],
  ])("rejects %s", (_label, overrides, code) => {
    expect(() => service.createBooking(request(overrides), nineAmTokyo)).toThrowError(
      expect.objectContaining({ code }),
    );
  });

  it("refuses a group that no longer fits in the slot", () => {
    service.createBooking(request({ items: [{ planId: "lace", quantity: 6 }] }), nineAmTokyo);
    expect(() => service.createBooking(request({ items: [{ planId: "lace", quantity: 3 }] }), nineAmTokyo)).toThrowError(
      expect.objectContaining({ code: "slot_full" }),
    );
  });

  it("frees the places of an expired hold", () => {
    service.createBooking(request({ items: [{ planId: "lace", quantity: 6 }] }), nineAmTokyo);
    const later = service.createBooking(request({ items: [{ planId: "lace", quantity: 3 }] }), minutesLater(16));
    expect(later.status).toBe("pending");
  });

  it("only rents yukata from June to September", () => {
    expect(() => service.createBooking(request({ items: [{ planId: "yukata", quantity: 1 }] }), nineAmTokyo)).toThrowError(
      expect.objectContaining({ code: "out_of_season" }),
    );
    const summer = new Date("2027-06-30T00:00:00Z");
    const booking = service.createBooking(
      request({ items: [{ planId: "yukata", quantity: 1 }], date: "2027-07-02" }),
      summer,
    );
    expect(booking.status).toBe("pending");
  });

  it("counts held places in the availability it reports", () => {
    service.createBooking(request({ items: [{ planId: "lace", quantity: 5 }] }), nineAmTokyo);
    const day = service.dayAvailability("2026-12-02", 1, nineAmTokyo);
    expect(day.slots.find((s) => s.time === "13:00")?.remaining).toBe(3);
  });

  describe("holdForPayment", () => {
    it("keeps an active hold as it is", () => {
      const booking = service.createBooking(request(), nineAmTokyo);
      expect(service.holdForPayment(booking.id, minutesLater(5)).holdExpiresAt).toBe(booking.holdExpiresAt);
    });

    it("renews an expired hold while the slot still has room", () => {
      const booking = service.createBooking(request(), nineAmTokyo);
      expect(service.holdForPayment(booking.id, minutesLater(20)).holdExpiresAt).toBe(minutesLater(35).toISOString());
    });

    it("refuses when the expired hold lost its places", () => {
      const booking = service.createBooking(request({ items: [{ planId: "lace", quantity: 3 }] }), nineAmTokyo);
      service.createBooking(request({ items: [{ planId: "lace", quantity: 6 }] }), minutesLater(16));
      expect(() => service.holdForPayment(booking.id, minutesLater(17))).toThrowError(
        expect.objectContaining({ code: "hold_expired" }),
      );
    });
  });

  it("remembers the language the guest booked in, for later messages", () => {
    expect(service.createBooking(request({ locale: "ja" }), nineAmTokyo).locale).toBe("ja");
    expect(service.createBooking(request(), nineAmTokyo).locale).toBe("en");
  });

  it("hides contact details in the public view", () => {
    const booking = service.createBooking(request(), nineAmTokyo);
    const visible = toPublicBooking(booking);
    expect(visible.contact).toEqual({ name: "Mai Tran", email: "ma•••@example.com" });
    expect(JSON.stringify(visible)).not.toContain("+81 90");
  });

  describe("confirmBooking", () => {
    const payment = (amount: number, reference = "pi_123") => ({
      provider: "stripe" as const,
      reference,
      amount,
      currency: "JPY" as const,
    });

    it("confirms a booking once the full deposit is paid", () => {
      const booking = service.createBooking(request(), nineAmTokyo);
      const confirmed = service.confirmBooking(booking.id, payment(3600), minutesLater(3));
      expect(confirmed.status).toBe("confirmed");
      expect(confirmed.payment).toMatchObject({ provider: "stripe", reference: "pi_123", amount: 3600 });
      expect(confirmed.payment?.paidAt).toBe(minutesLater(3).toISOString());
    });

    it("rejects a payment that does not match the deposit", () => {
      const booking = service.createBooking(request(), nineAmTokyo);
      expect(() => service.confirmBooking(booking.id, payment(100), minutesLater(3))).toThrowError(
        expect.objectContaining({ code: "amount_mismatch" }),
      );
    });

    it("treats a repeated confirmation with the same payment as success", () => {
      const booking = service.createBooking(request(), nineAmTokyo);
      service.confirmBooking(booking.id, payment(3600), minutesLater(3));
      expect(service.confirmBooking(booking.id, payment(3600), minutesLater(4)).status).toBe("confirmed");
      expect(() => service.confirmBooking(booking.id, payment(3600, "pi_other"), minutesLater(4))).toThrowError(
        expect.objectContaining({ code: "already_paid" }),
      );
    });

    it("still confirms a late payment when the slot has room", () => {
      const booking = service.createBooking(request(), nineAmTokyo);
      expect(service.confirmBooking(booking.id, payment(3600), minutesLater(20)).status).toBe("confirmed");
    });

    it("reports a late payment whose slot was taken meanwhile", () => {
      const booking = service.createBooking(request({ items: [{ planId: "lace", quantity: 3 }] }), nineAmTokyo);
      service.createBooking(request({ items: [{ planId: "lace", quantity: 6 }] }), minutesLater(16));
      expect(() => service.confirmBooking(booking.id, payment(8100), minutesLater(18))).toThrowError(
        expect.objectContaining({ code: "slot_taken" }),
      );
    });

    it("rejects an unknown booking", () => {
      expect(() => service.confirmBooking("missing", payment(3600), nineAmTokyo)).toThrowError(
        expect.objectContaining({ code: "not_found" }),
      );
    });
  });
});
