import { describe, expect, it } from "vitest";

import type { Booking } from "@/lib/booking/types";

import { bookingsCsv } from "./csv";
import { buildReport, countryOf } from "./report";

const now = new Date("2026-12-15T03:00:00Z"); // 12:00 in Tokyo

let next = 0;
function booking(overrides: Partial<Booking> = {}): Booking {
  next += 1;
  return {
    id: `id-${next}`,
    reference: `SK-TEST${next}`,
    status: "confirmed",
    createdAt: "2026-12-01T00:00:00.000Z",
    holdExpiresAt: "2026-12-01T00:15:00.000Z",
    date: "2026-12-20",
    time: "10:00",
    guests: 2,
    quote: {
      lines: [{ kind: "plan", id: "standard", name: "Standard Kimono", quantity: 2, unitPrice: 6000, amount: 12000, fromPrice: false }],
      guests: 2,
      total: 12000,
      deposit: 3600,
      balance: 8400,
      depositRate: 0.3,
      hasRangePrice: false,
    },
    contact: { name: "Mai Tran", email: "mai@example.com", phone: "+82 10 1234 5678", notes: "" },
    locale: "ko",
    payment: { provider: "stripe", reference: `pi_${next}`, amount: 3600, currency: "JPY", paidAt: "2026-12-01T00:05:00.000Z" },
    ...overrides,
  };
}

describe("countryOf", () => {
  it("reads the country from the calling code, longest code first", () => {
    expect(countryOf("+82 10 1234 5678")).toBe("Hàn Quốc");
    expect(countryOf("+886 912 345 678")).toBe("Đài Loan");
    expect(countryOf("+852 9123 4567")).toBe("Hồng Kông");
    expect(countryOf("+86 138 0000 0000")).toBe("Trung Quốc");
    expect(countryOf("+1 415 555 0100")).toBe("Mỹ / Canada");
    expect(countryOf("0084 912 345 678")).toBe("Việt Nam");
  });

  it("does not guess without a calling code", () => {
    expect(countryOf("090-1234-5678")).toBe("Không rõ");
    expect(countryOf("")).toBe("Không rõ");
    expect(countryOf("+999 123")).toBe("Khác");
  });
});

describe("buildReport", () => {
  it("adds up deposits, refunds and money taken at the shop", () => {
    const report = buildReport(
      [
        booking({ status: "completed", date: "2026-12-10", balancePaid: { amount: 8400, method: "cash" } }),
        booking({ status: "checked_in", date: "2026-12-15" }),
        booking({ status: "confirmed" }),
        booking({ status: "cancelled", refund: { amount: 3600, reference: "re_1" } }),
        booking({ status: "cancelled", refund: { amount: 0 } }),
        booking({ status: "no_show", date: "2026-12-12" }),
      ],
      { from: "2026-12-01", to: "2026-12-31" },
      now,
    );

    expect(report.bookings).toBe(4);
    expect(report.guests).toBe(8);
    expect(report.cancelled).toBe(2);
    expect(report.money).toEqual({
      depositsTaken: 6 * 3600,
      refunded: 3600,
      depositsKept: 5 * 3600,
      balanceCollected: 8400,
      balanceDue: 2 * 8400,
      takings: 5 * 3600 + 8400,
    });
  });

  it("counts what is still to collect from the deposit actually paid", () => {
    const noDeposit = booking({ source: "admin", payment: undefined });
    const report = buildReport([noDeposit], { from: "2026-12-01", to: "2026-12-31" }, now);
    expect(report.money.balanceDue).toBe(12000);
    expect(report.sources).toEqual({ web: 0, admin: 1 });
  });

  it("gives the no-show rate of visits that are over, and past bookings nobody marked", () => {
    const report = buildReport(
      [
        booking({ status: "completed", date: "2026-12-10" }),
        booking({ status: "completed", date: "2026-12-11" }),
        booking({ status: "checked_in", date: "2026-12-14" }),
        booking({ status: "no_show", date: "2026-12-12" }),
        booking({ status: "confirmed", date: "2026-12-13" }),
        booking({ status: "confirmed", date: "2026-12-15" }),
      ],
      { from: "2026-12-01", to: "2026-12-31" },
      now,
    );
    expect(report.visits).toEqual({ done: 3, noShow: 1, noShowRate: 0.25, unmarked: 1 });
  });

  it("has no no-show rate before any visit is over", () => {
    expect(buildReport([booking()], { from: "2026-12-01", to: "2026-12-31" }, now).visits.noShowRate).toBeNull();
  });

  it("breaks bookings down by plan, photoshoot, language and country, leaving out cancelled ones", () => {
    const withPhoto = booking({
      locale: "ja",
      contact: { name: "A", email: "a@example.com", phone: "+81 90 0000 0000", notes: "" },
      guests: 3,
      quote: {
        lines: [
          { kind: "plan", id: "standard", name: "Standard Kimono", quantity: 1, unitPrice: 6000, amount: 6000, fromPrice: false },
          { kind: "plan", id: "kids", name: "Kids Kimono", quantity: 2, unitPrice: 6000, amount: 12000, fromPrice: false },
          { kind: "photoshoot", id: "photo-60", name: "60-minute photoshoot", quantity: 1, unitPrice: 20000, amount: 20000, fromPrice: false },
        ],
        guests: 3,
        total: 38000,
        deposit: 11400,
        balance: 26600,
        depositRate: 0.3,
        hasRangePrice: false,
      },
    });
    const report = buildReport(
      [booking(), booking(), withPhoto, booking({ status: "cancelled", locale: "en" })],
      { from: "2026-12-01", to: "2026-12-31" },
      now,
    );

    expect(report.plans).toEqual([
      { id: "standard", name: "Standard Kimono", quantity: 5, amount: 30000 },
      { id: "kids", name: "Kids Kimono", quantity: 2, amount: 12000 },
    ]);
    expect(report.photoshoots).toEqual([{ id: "photo-60", name: "60-minute photoshoot", count: 1, amount: 20000 }]);
    expect(report.languages).toEqual([
      { locale: "ko", bookings: 2, guests: 4 },
      { locale: "ja", bookings: 1, guests: 3 },
    ]);
    expect(report.countries).toEqual([
      { country: "Hàn Quốc", bookings: 2, guests: 4 },
      { country: "Nhật Bản", bookings: 1, guests: 3 },
    ]);
  });
});

describe("bookingsCsv", () => {
  const parse = (csv: string) => csv.replace(/^﻿/, "").trimEnd().split("\r\n");

  it("starts with a byte order mark so Excel reads Japanese and Vietnamese text", () => {
    const csv = bookingsCsv([booking()]);
    expect(csv.startsWith("﻿")).toBe(true);
    const [header, row] = parse(csv);
    expect(header.split(",").slice(0, 4)).toEqual(["Mã", "Trạng thái", "Ngày", "Giờ"]);
    expect(row.startsWith(`SK-TEST${next},Đã xác nhận,2026-12-20,10:00,2,Mai Tran,mai@example.com,`)).toBe(true);
  });

  it("quotes commas, quotes and line breaks", () => {
    const csv = bookingsCsv([booking({ contact: { name: 'Lee, "Jay"', email: "j@example.com", phone: "", notes: "line 1\nline 2" } })]);
    expect(csv).toContain('"Lee, ""Jay"""');
    expect(csv).toContain('"line 1\nline 2"');
  });

  it("stops text from running as a spreadsheet formula", () => {
    const csv = bookingsCsv([
      booking({ contact: { name: "=HYPERLINK(\"http://x\")", email: "a@example.com", phone: "+82 10 1234 5678", notes: "@SUM(1)" } }),
    ]);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).toContain("'@SUM(1)");
    expect(csv).not.toMatch(/,=|,@/);
    // A phone number has no letters, so it cannot call a function; a tab keeps it as text in Excel.
    expect(csv).toContain(",\t+82 10 1234 5678,");
  });

  it("writes times in Tokyo time and money as plain numbers", () => {
    const [, row] = parse(bookingsCsv([booking({ status: "completed", completedAt: "2026-12-20T03:30:00.000Z", balancePaid: { amount: 8400, method: "card" } })]));
    expect(row).toContain(",2026-12-01 09:05,");
    expect(row).toContain(",8400,Thẻ,");
    expect(row).toContain(",2026-12-20 12:30,");
  });
});
