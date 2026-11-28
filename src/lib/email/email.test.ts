import { beforeEach, describe, expect, it, vi } from "vitest";

import { locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries/load";
import { createManageService } from "@/lib/booking/manage";
import { createBookingService } from "@/lib/booking/service";
import { createSqlBookingStore, type SqlDatabase } from "@/lib/booking/sql-store";
import { createTestDatabase } from "@/lib/booking/test-database";
import type { Booking, BookingRequest } from "@/lib/booking/types";

import { notifyBookingConfirmed, notifyGuestCancelled, notifyGuestRescheduled, notifyPaymentAlert, sendDueReminders } from "./notify";
import { sendEmail, type EmailMessage } from "./send";
import { guestEmail, shopChangeEmail, shopEmail } from "./templates";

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
    for (const kind of ["confirmed", "reminder", "rescheduled"] as const) {
      const message = guestEmail(kind, { ...confirmed, locale }, dict);
      expect(message.to).toBe("mai@example.com");
      expect(message.subject).toContain("SK-ABC234");
      for (const part of [message.subject, message.text, message.html]) expect(part).not.toMatch(/\{\w+\}/);
      expect(message.text).toContain("¥3,600");
      expect(message.text).toContain("¥18,400");
      expect(message.text).toContain(dict.plans.items.standard.name);
    }
  });

  it.each(locales)("tell the guest (%s) what happens to the deposit when they cancel", async (locale) => {
    const dict = await getDictionary(locale);
    const cancelled = { ...confirmed, locale, status: "cancelled" as const };
    const messages = (["sent", "manual", "failed", "none"] as const).map((status) =>
      guestEmail("cancelled", cancelled, dict, { refund: { amount: status === "none" ? 0 : 3600, status } }),
    );
    for (const message of messages) {
      expect(message.subject).toContain("SK-ABC234");
      for (const part of [message.subject, message.text, message.html]) expect(part).not.toMatch(/\{\w+\}/);
      expect(message.text).not.toContain(dict.email.manageButton);
    }
    expect(new Set(messages.map((m) => m.text)).size).toBe(4);
    expect(messages[0].text).toContain(dict.email.refundSent.replace("{amount}", "¥3,600"));
    expect(messages[3].text).toContain(dict.email.noRefund);
  });

  it("put the new date and time in the subject of a change", async () => {
    const message = guestEmail("rescheduled", { ...confirmed, locale: "en", date: "2026-12-11", time: "10:30" }, await getDictionary("en"));
    expect(message.subject).toContain("10:30");
    expect(message.subject).toMatch(/December 11|11 December/);
  });

  it("link to the page where the guest can change or cancel", async () => {
    const dict = await getDictionary("en");
    const url = "https://kimonosunny.phlybi.io.vn/ja/book/manage?token=abc_DEF-123";
    const message = guestEmail("confirmed", confirmed, dict, { manageUrl: url });
    expect(message.text).toContain(url);
    expect(message.html).toContain(`href="${url}"`);
    expect(message.html).toContain(dict.email.manageButton);
    expect(guestEmail("confirmed", confirmed, dict).html).not.toContain("book/manage");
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

describe("shop change emails", () => {
  it("say what the guest changed, in Vietnamese", () => {
    const moved = shopChangeEmail({ ...confirmed, date: "2026-12-11" }, "shop@example.com", { from: { date: "2026-12-10", time: "13:00" } });
    expect(moved.subject).toContain("2026-12-10 13:00 → 2026-12-11 13:00");
    expect(moved.text).toContain(`/admin/bookings/${confirmed.id}`);

    const cancelled = { ...confirmed, status: "cancelled" as const };
    expect(shopChangeEmail(cancelled, "shop@example.com", { refund: { amount: 3600, status: "sent" } }).text).toContain("¥3,600");
    expect(shopChangeEmail(cancelled, "shop@example.com", { refund: { amount: 3600, status: "failed" } }).text).toContain("hoàn thủ công");
    expect(shopChangeEmail(cancelled, "shop@example.com", { refund: { amount: 3600, status: "manual" } }).text).toContain("hoàn thủ công");
    expect(shopChangeEmail(cancelled, "shop@example.com", { refund: { amount: 0, status: "none" } }).text).toContain("Không hoàn");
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

  it("puts a working change-or-cancel link in the confirmation and the reminder", async () => {
    const booking = await book();
    await notifyBookingConfirmed(booking, { db, send, env: {} });
    await sendDueReminders(db, nineAmTokyo, send);
    expect(sent).toHaveLength(2);
    const manage = createManageService(db, { bookings: service(), refund: async () => ({ reference: "re_1" }) });
    for (const message of sent) {
      const token = message.text.match(/https:\/\/kimonosunny\.phlybi\.io\.vn\/ko\/book\/manage\?token=([\w-]+)/)?.[1];
      expect(token, message.subject).toBeTruthy();
      expect((await manage.view(token!, nineAmTokyo)).booking.id).toBe(booking.id);
    }
  });

  it("confirms a change or cancellation to the guest, with a fresh link, and tells the shop", async () => {
    const booking = await book({ date: "2026-12-10" });
    const env = { SHOP_EMAIL: "shop@example.com" };
    await notifyGuestRescheduled({ ...booking, date: "2026-12-11" }, { date: "2026-12-10", time: "13:00" }, { db, send, env });
    expect(sent.map((m) => m.to)).toEqual(["mai@example.com", "shop@example.com"]);
    expect(sent[0].text).toMatch(/book\/manage\?token=/);

    sent = [];
    await notifyGuestCancelled({ ...booking, status: "cancelled" }, { amount: 3600, status: "sent" }, { db, send, env });
    expect(sent.map((m) => m.to)).toEqual(["mai@example.com", "shop@example.com"]);
    expect(sent[0].text).not.toMatch(/book\/manage/);
  });

  it("alerts the shop about a payment that needs a person, when the shop has an address", async () => {
    await notifyPaymentAlert({ title: "Khách trả cọc 2 lần", rows: [["Mã", "SK-1"]] }, { send, env: {} });
    expect(sent).toHaveLength(0);
    await notifyPaymentAlert({ title: "Khách trả cọc 2 lần", rows: [["Mã", "SK-1"]] }, { send, env: { SHOP_EMAIL: "shop@example.com" } });
    expect(sent[0]).toMatchObject({ to: "shop@example.com" });
    expect(sent[0].subject).toContain("Khách trả cọc 2 lần");
    expect(sent[0].text).toContain("/admin/payments");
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
