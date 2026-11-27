import { describe, expect, it } from "vitest";

import { BookingError } from "./errors";
import { computeQuote, depositFor } from "./pricing";

describe("computeQuote", () => {
  it("adds plans and the photoshoot, then takes a 30% deposit", () => {
    const quote = computeQuote({
      items: [
        { planId: "standard", quantity: 2 },
        { planId: "men-basic", quantity: 1 },
      ],
      photoshootId: "photo-30",
    });

    expect(quote.lines).toEqual([
      { kind: "plan", id: "standard", name: "Standard Kimono", quantity: 2, unitPrice: 6000, amount: 12000, fromPrice: false },
      { kind: "plan", id: "men-basic", name: "Men Basic Kimono", quantity: 1, unitPrice: 6000, amount: 6000, fromPrice: false },
      { kind: "photoshoot", id: "photo-30", name: "30-minute photoshoot", quantity: 1, unitPrice: 10000, amount: 10000, fromPrice: false },
    ]);
    expect(quote.guests).toBe(3);
    expect(quote.total).toBe(28000);
    expect(quote.deposit).toBe(8400);
    expect(quote.balance).toBe(19600);
    expect(quote.depositRate).toBe(0.3);
  });

  it("merges repeated plans into one line", () => {
    const quote = computeQuote({
      items: [
        { planId: "lace", quantity: 1 },
        { planId: "lace", quantity: 2 },
      ],
    });
    expect(quote.lines).toHaveLength(1);
    expect(quote.lines[0]).toMatchObject({ id: "lace", quantity: 3, amount: 27000 });
  });

  it("drops plans with a quantity of zero", () => {
    const quote = computeQuote({
      items: [
        { planId: "lace", quantity: 0 },
        { planId: "kids", quantity: 1 },
      ],
    });
    expect(quote.lines.map((l) => l.id)).toEqual(["kids"]);
  });

  it("flags plans whose final price is set in store", () => {
    const quote = computeQuote({ items: [{ planId: "premium-furisode", quantity: 1 }] });
    expect(quote.lines[0]).toMatchObject({ unitPrice: 20000, fromPrice: true });
    expect(quote.hasRangePrice).toBe(true);
  });

  it.each([
    ["an unknown plan", { items: [{ planId: "nope", quantity: 1 }] }, "unknown_item"],
    ["no plan at all", { items: [], photoshootId: "photo-30" }, "no_guests"],
    ["a fractional quantity", { items: [{ planId: "lace", quantity: 1.5 }] }, "invalid_quantity"],
    ["a negative quantity", { items: [{ planId: "lace", quantity: -1 }] }, "invalid_quantity"],
    ["too many guests", { items: [{ planId: "lace", quantity: 7 }] }, "too_many_guests"],
    ["an unknown photoshoot", { items: [{ planId: "lace", quantity: 1 }], photoshootId: "photo-5" }, "unknown_item"],
  ])("rejects %s", (_label, selection, code) => {
    expect(() => computeQuote(selection)).toThrowError(expect.objectContaining({ code }));
    expect(() => computeQuote(selection)).toThrowError(BookingError);
  });
});

describe("depositFor", () => {
  it("rounds the deposit up to the next ¥100", () => {
    expect(depositFor(12345)).toBe(3800);
    expect(depositFor(10000)).toBe(3000);
  });

  it("never asks for more than the total", () => {
    expect(depositFor(50)).toBe(50);
  });
});
