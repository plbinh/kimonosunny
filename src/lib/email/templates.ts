import { formatDateLong } from "@/components/booking/format";
import { findPhotoshoot, formatYen } from "@/data/pricing";
import { contact as shop, SITE_URL } from "@/data/contact";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { interpolate, plural } from "@/i18n/text";
import { languageLabel, providerLabel } from "@/lib/admin/labels";
import type { Booking, QuoteLine } from "@/lib/booking/types";

import type { EmailMessage } from "./send";

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function lineName(line: QuoteLine, dict: Dictionary) {
  if (line.kind === "photoshoot") {
    const shoot = findPhotoshoot(line.id);
    return shoot ? interpolate(dict.photoshoot.name, { minutes: shoot.minutes }) : line.name;
  }
  return (dict.plans.items as Record<string, { name: string }>)[line.id]?.name ?? line.name;
}

/** Rows of label and value, written as plain text and as a small HTML table. */
function render(paragraphs: { before: string[]; rows: [string, string][]; after: string[] }) {
  const text = [...paragraphs.before, "", ...paragraphs.rows.map(([k, v]) => (k ? `${k}: ${v}` : v)), "", ...paragraphs.after].join(
    "\n",
  );
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f5efe6;font-family:Arial,sans-serif;color:#1c1915">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:28px">
<p style="font-size:20px;margin:0 0 20px;font-family:Georgia,serif">Sunny Kimono Rental</p>
${paragraphs.before.map((p) => `<p style="line-height:1.6">${escape(p)}</p>`).join("\n")}
<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
${paragraphs.rows
  .map(
    ([k, v]) =>
      `<tr><td style="padding:6px 0;color:#5f574c;border-top:1px solid #eee">${escape(k)}</td><td style="padding:6px 0;text-align:right;border-top:1px solid #eee">${escape(v)}</td></tr>`,
  )
  .join("\n")}
</table>
${paragraphs.after.map((p) => `<p style="line-height:1.6;white-space:pre-line">${escape(p)}</p>`).join("\n")}
</div></body></html>`;
  return { text, html };
}

/** The email a guest gets when the booking is confirmed, or the day before the visit. */
export function guestEmail(kind: "confirmed" | "reminder", booking: Booking, dict: Dictionary): EmailMessage {
  const t = dict.email;
  const c = dict.booking.confirmation;
  const locale = booking.locale;
  const balance = formatYen(booking.quote.balance);
  const [firstAddress, secondAddress] = locale === "ja" ? [shop.addressJa, shop.address] : [shop.address, shop.addressJa];

  const { text, html } = render({
    before: [interpolate(t.greeting, { name: booking.contact.name }), kind === "confirmed" ? t.confirmedIntro : t.reminderIntro],
    rows: [
      [c.bookingNumber, booking.reference],
      [c.date, formatDateLong(booking.date, locale)],
      [c.arriveAt, interpolate(c.arriveTime, { time: booking.time })],
      [c.guests, plural(locale, c.guestCount, booking.guests)],
      ...booking.quote.lines.map(
        (line): [string, string] => [
          line.kind === "plan" ? `${line.quantity} × ${lineName(line, dict)}` : lineName(line, dict),
          formatYen(line.amount),
        ],
      ),
      ...(booking.payment ? [[t.depositPaid, formatYen(booking.payment.amount)] as [string, string]] : []),
      [c.toPayInStore, booking.quote.hasRangePrice ? interpolate(dict.booking.summary.priceFrom, { price: balance }) : balance],
      [t.address, `${firstAddress} / ${secondAddress}`],
      [t.map, shop.mapUrl],
    ],
    after: [t.policy, `${t.closing}\nSunny Kimono Rental · ${shop.email} · ${shop.phone}`],
  });

  const subject = interpolate(kind === "confirmed" ? t.confirmedSubject : t.reminderSubject, {
    reference: booking.reference,
    time: booking.time,
  });
  return { to: booking.contact.email, subject, text, html };
}

/** The shop's own notice of a new confirmed booking, in Vietnamese like the admin. */
export function shopEmail(booking: Booking, to: string): EmailMessage {
  const plans = booking.quote.lines.map((l) => (l.kind === "plan" ? `${l.quantity} × ${l.name}` : l.name)).join("; ");
  const deposit = booking.payment
    ? `${formatYen(booking.payment.amount)} (${providerLabel[booking.payment.provider]})`
    : "Chưa đặt cọc";
  const { text, html } = render({
    before: ["Có lịch hẹn mới đã được xác nhận."],
    rows: [
      ["Mã", booking.reference],
      ["Ngày giờ", `${booking.date} ${booking.time}`],
      ["Khách", `${booking.contact.name} · ${booking.guests} người`],
      ["Email", booking.contact.email],
      ["Điện thoại", booking.contact.phone],
      ["Ngôn ngữ", languageLabel[booking.locale]],
      ["Gói", plans],
      ["Đã cọc", deposit],
      ["Còn thu tại tiệm", formatYen(booking.quote.balance)],
      ["Ghi chú của khách", booking.contact.notes || "—"],
    ],
    after: [`Xem trong trang quản trị: ${SITE_URL}/admin/bookings/${booking.id}`],
  });
  return { to, subject: `Lịch hẹn mới ${booking.reference} — ${booking.date} ${booking.time}`, text, html };
}
