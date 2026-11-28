import { formatDateLong } from "@/components/booking/format";
import { findPhotoshoot, formatYen } from "@/data/pricing";
import { contact as shop, SITE_URL } from "@/data/contact";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { interpolate, plural } from "@/i18n/text";
import { languageLabel, providerLabel } from "@/lib/admin/labels";
import type { GuestRefund } from "@/lib/booking/manage";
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

type Content = { before: string[]; rows: [string, string][]; action?: { label: string; url: string }; after: string[] };

/** Rows of label and value, and an optional button, written as plain text and as simple HTML. */
function render(paragraphs: Content) {
  const text = [
    ...paragraphs.before,
    "",
    ...paragraphs.rows.map(([k, v]) => (k ? `${k}: ${v}` : v)),
    ...(paragraphs.action ? ["", `${paragraphs.action.label}: ${paragraphs.action.url}`] : []),
    "",
    ...paragraphs.after,
  ].join("\n");
  const button = paragraphs.action
    ? `<p style="margin:24px 0"><a href="${escape(paragraphs.action.url)}" style="display:inline-block;background:#1c1915;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${escape(paragraphs.action.label)}</a></p>`
    : "";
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
${button}
${paragraphs.after.map((p) => `<p style="line-height:1.6;white-space:pre-line">${escape(p)}</p>`).join("\n")}
</div></body></html>`;
  return { text, html };
}

export type GuestEmailKind = "confirmed" | "reminder" | "rescheduled" | "cancelled";

/** What to tell the guest about their deposit after they cancelled. */
function refundText(refund: GuestRefund | undefined, booking: Booking, dict: Dictionary) {
  const t = dict.email;
  if (!booking.payment || !refund) return [];
  const amount = formatYen(refund.amount);
  if (refund.status === "none" || refund.amount === 0) return [t.noRefund];
  const text = { sent: t.refundSent, manual: t.refundManual, failed: t.refundLater }[refund.status];
  return [interpolate(text, { amount })];
}

/**
 * The emails a guest gets, in the language they booked in: the confirmation, the reminder the day
 * before, and the confirmations of a change or cancellation they made. `manageUrl` adds the button to
 * the page where they can change or cancel.
 */
export function guestEmail(
  kind: GuestEmailKind,
  booking: Booking,
  dict: Dictionary,
  extra: { manageUrl?: string; refund?: GuestRefund } = {},
): EmailMessage {
  const t = dict.email;
  const c = dict.booking.confirmation;
  const locale = booking.locale;
  const balance = formatYen(booking.quote.balance);
  const [firstAddress, secondAddress] = locale === "ja" ? [shop.addressJa, shop.address] : [shop.address, shop.addressJa];
  const cancelled = kind === "cancelled";
  const intro = { confirmed: t.confirmedIntro, reminder: t.reminderIntro, rescheduled: t.rescheduledIntro, cancelled: t.cancelledIntro }[
    kind
  ];

  const visit: [string, string][] = [
    [c.bookingNumber, booking.reference],
    [c.date, formatDateLong(booking.date, locale)],
    [c.arriveAt, interpolate(c.arriveTime, { time: booking.time })],
    [c.guests, plural(locale, c.guestCount, booking.guests)],
  ];
  const deposit: [string, string][] = booking.payment ? [[t.depositPaid, formatYen(booking.payment.amount)]] : [];
  const contactLine = `Sunny Kimono Rental · ${shop.email} · ${shop.phone}`;

  const { text, html } = render(
    cancelled
      ? {
          before: [interpolate(t.greeting, { name: booking.contact.name }), intro],
          rows: [...visit, ...deposit],
          after: [...refundText(extra.refund, booking, dict), `${t.cancelledClosing}\n${contactLine}`],
        }
      : {
          before: [interpolate(t.greeting, { name: booking.contact.name }), intro],
          rows: [
            ...visit,
            ...booking.quote.lines.map(
              (line): [string, string] => [
                line.kind === "plan" ? `${line.quantity} × ${lineName(line, dict)}` : lineName(line, dict),
                formatYen(line.amount),
              ],
            ),
            ...deposit,
            [c.toPayInStore, booking.quote.hasRangePrice ? interpolate(dict.booking.summary.priceFrom, { price: balance }) : balance],
            [t.address, `${firstAddress} / ${secondAddress}`],
            [t.map, shop.mapUrl],
          ],
          action: extra.manageUrl ? { label: t.manageButton, url: extra.manageUrl } : undefined,
          after: [t.policy, `${t.closing}\n${contactLine}`],
        },
  );

  const subject = interpolate(
    { confirmed: t.confirmedSubject, reminder: t.reminderSubject, rescheduled: t.rescheduledSubject, cancelled: t.cancelledSubject }[kind],
    { reference: booking.reference, time: booking.time, date: formatDateLong(booking.date, locale) },
  );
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

/** What a guest's refund means for the shop, in Vietnamese. */
function shopRefundText(refund: GuestRefund) {
  if (refund.status === "none" || refund.amount === 0) return "Không hoàn (huỷ trong vòng 3 ngày trước ngày đến)";
  const amount = formatYen(refund.amount);
  if (refund.status === "sent") return `${amount}, đã hoàn tự động`;
  if (refund.status === "manual") return `${amount}, cọc thu tại tiệm: cần hoàn thủ công cho khách`;
  return `${amount}, hoàn tự động thất bại: cần hoàn thủ công trong Stripe hoặc PayPal`;
}

/** Tells the shop, in Vietnamese, that a guest moved or cancelled their booking from the emailed link. */
export function shopChangeEmail(
  booking: Booking,
  to: string,
  change: { from: { date: string; time: string } } | { refund: GuestRefund },
): EmailMessage {
  const moved = "from" in change;
  const subject = moved
    ? `Khách đổi lịch hẹn ${booking.reference}: ${change.from.date} ${change.from.time} → ${booking.date} ${booking.time}`
    : `Khách huỷ lịch hẹn ${booking.reference} — ${booking.date} ${booking.time}`;
  const { text, html } = render({
    before: [moved ? "Khách đã tự đổi giờ qua link trong email." : "Khách đã tự huỷ lịch hẹn qua link trong email."],
    rows: [
      ["Mã", booking.reference],
      ...(moved
        ? ([
            ["Giờ cũ", `${change.from.date} ${change.from.time}`],
            ["Giờ mới", `${booking.date} ${booking.time}`],
          ] as [string, string][])
        : ([
            ["Ngày giờ", `${booking.date} ${booking.time}`],
            ["Hoàn cọc", shopRefundText(change.refund)],
          ] as [string, string][])),
      ["Khách", `${booking.contact.name} · ${booking.guests} người`],
      ["Điện thoại", booking.contact.phone || "—"],
    ],
    after: [`Xem trong trang quản trị: ${SITE_URL}/admin/bookings/${booking.id}`],
  });
  return { to, subject, text, html };
}

/** A payment the shop has to look at, such as a deposit paid twice or for a slot that was gone. */
export function paymentAlertEmail(to: string, alert: { title: string; rows: [string, string][] }): EmailMessage {
  const { text, html } = render({
    before: [`Cần xử lý: ${alert.title}`],
    rows: alert.rows,
    after: [`Xem và đánh dấu đã xử lý: ${SITE_URL}/admin/payments`],
  });
  return { to, subject: `Cần xử lý thanh toán: ${alert.title}`, text, html };
}
