import { beforeEach, describe, expect, it, vi } from "vitest";

import { locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries/load";
import { createBookingService } from "@/lib/booking/service";
import { createSqlBookingStore, type SqlDatabase } from "@/lib/booking/sql-store";
import { createTestDatabase } from "@/lib/booking/test-database";
import type { Booking, BookingRequest } from "@/lib/booking/types";

import { notifyBookingConfirmed, sendDueReminders } from "./notify";
import { sendEmail, type EmailMessage } from "./send";
import { guestEmail, shopEmail } from "./templates";

const nineAmTokyo = new Date("2026-12-01T00:00:00Z");

const confirmed: Booking = {
  id: "7f0c1b8e-3f7e-4a4f-9a51-1c2d3e4f5a6b",
  reference: "SK-ABC234",
  status: "confirmed",
  createdAt: nineAmTokyo.toISOString(),
  holdExpiresAt: nineAmTokyo.toISOString(),
  date: "2026-12-10",
  time: "13:00",
  guests: 2,
  quote: {
    lines: [
      { kind: "plan", id: "standard", name: "Standard Kimono", quantity: 2, unitPrice: 6000, amount: 12000, fromPrice: false },
      { kind: "photoshoot", id: "photo-30", name: "30-minute photoshoot", quantity: 1, unitPrice: 10000, amount: 10000, fromPrice: false },
    ],
    guests: 2,
    total: 22000,
    deposit: 3600,
    balance: 18400,
    depositRate: 0.3,
    hasRangePrice: false,
  },
  contact: { name: "Mai Tran", email: "mai@example.com", phone: "+84 912 345 678", notes: "Long hair" },
  locale: "ja",
  payment: { provider: "stripe", reference: "pi_1", amount: 3600, currency: "JPY", paidAt: nineAmTokyo.toISOString() },
};

describe("guest emails", () => {
  it.each(locales)("are written in the guest's language (%s), with nothing left to fill in", async (locale) => {
    const dict = await getDictionary(locale);
    for (const kind of ["confirmed", "reminder"] as const) {
      const message = guestEmail(kind, { ...confirmed, locale }, dict);
      expect(message.to).toBe("mai@example.com");
      expect(message.subject).toContain("SK-ABC234");
      for (const part of [message.subject, message.text, message.html]) expect(part).not.toMatch(/\{\w+\}/);
      expect(message.text).toContain("¥3,600");
      expect(message.text).toContain("¥18,400");
      expect(message.text).toContain(dict.plans.items.standard.name);
    }
  });

  it("escapes what the guest typed in the HTML version", async () => {
    const message = guestEmail("confirmed", { ...confirmed, contact: { ...confirmed.contact, name: "<b>Mai</b>" } }, await getDictionary("en"));
    expect(message.html).toContain("&lt;b&gt;Mai&lt;/b&gt;");
    expect(message.html).not.toContain("<b>Mai</b>");
  });
});

describe("shop email", () => {
  it("tells the shop, in Vietnamese, who is coming and links to the admin", () => {
    const message = shopEmail(confirmed, "shop@example.com");
    expect(message.to).toBe("shop@example.com");
    expect(message.subject).toContain("SK-ABC234");
    expect(message.text).toContain("+84 912 345 678");
    expect(message.text).toContain("Long hair");
    expect(message.text).toContain(`/admin/bookings/${confirmed.id}`);
    expect(message.text).toContain("Tiếng Nhật");
  });
});

describe("sendEmail", () => {
  const message: EmailMessage = { to: "mai@example.com", subject: "Hi", text: "Hello", html: "<p>Hello</p>" };

  it("only logs in demo mode, when Resend is not set up", async () => {
    const fetch = vi.fn();
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await sendEmail(message, { fetch, env: {} })).toEqual({ mode: "demo" });
    expect(fetch).not.toHaveBeenCalled();
    expect(info.mock.calls[0].join(" ")).not.toContain("mai@example.com");
    info.mockRestore();
  });

  it("sends through Resend when a key and sender are set", async () => {
    const fetch = vi.fn(async () => Response.json({ id: "email_1" }));
    const result = await sendEmail(message, {
      fetch,
      env: { RESEND_API_KEY: "re_test", EMAIL_FROM: "Sunny <hello@example.com>", EMAIL_REPLY_TO: "shop@example.com" },
    });
    expect(result).toEqual({ mode: "sent", id: "email_1" });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer re_test");
    expect(JSON.parse(String(init.body))).toEqual({
      from: "Sunny <hello@example.com>",
      to: ["mai@example.com"],
      subject: "Hi",
      text: "Hello",
      html: "<p>Hello</p>",
      reply_to: "shop@example.com",
    });
  });
});

describe("booking notifications", () => {
  let db: SqlDatabase;
  let sent: EmailMessage[];
  const send = async (message: EmailMessage) => {
    sent.push(message);
    return { mode: "demo" as const };
  };
  const service = () => createBookingService(createSqlBookingStore(db));

  const book = async (overrides: Partial<BookingRequest> = {}) => {
    const booking = await service().createBooking(
      {
        items: [{ planId: "standard", quantity: 1 }],
        photoshootId: null,
        date: "2026-12-02",
        time: "13:00",
        contact: { name: "Mai Tran", email: "mai@example.com", phone: "+81 90 0000 0000", notes: "" },
        locale: "ko",
        ...overrides,
      },
      nineAmTokyo,
    );
    return service().confirmBooking(
      booking.id,
      { provider: "demo", reference: `demo_${booking.reference}`, amount: booking.quote.deposit, currency: "JPY" },
      nineAmTokyo,
    );
  };

  beforeEach(() => {
    db = createTestDatabase();
    sent = [];
  });

  it("emails the guest and the shop once per booking", async () => {
    const booking = await book();
    await notifyBookingConfirmed(booking, { db, send, env: { SHOP_EMAIL: "shop@example.com" } });
    await notifyBookingConfirmed(booking, { db, send, env: { SHOP_EMAIL: "shop@example.com" } });
    expect(sent.map((m) => m.to)).toEqual(["mai@example.com", "shop@example.com"]);
    expect(sent[0].subject).toContain("확정");
  });

  it("reminds guests coming tomorrow, once", async () => {
    await book();
    await book({ date: "2026-12-03" });
    const pending = await service().createBooking(
      {
        items: [{ planId: "standard", quantity: 1 }],
        photoshootId: null,
        date: "2026-12-02",
        time: "14:00",
        contact: { name: "Not Paid", email: "late@example.com", phone: "+81 90 0000 0001", notes: "" },
      },
      nineAmTokyo,
    );
    expect(pending.status).toBe("pending");

    expect(await sendDueReminders(db, nineAmTokyo, send)).toBe(1);
    expect(await sendDueReminders(db, nineAmTokyo, send)).toBe(0);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toContain("13:00");
  });
});
