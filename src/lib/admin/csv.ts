import { findPhotoshoot } from "@/data/pricing";
import type { Booking } from "@/lib/booking/types";

import { languageLabel, methodLabel, providerLabel, statusLabel } from "./labels";

/** "2026-12-01 09:05" in Tokyo time, or "" for no time. */
function tokyoTime(iso: string | undefined) {
  if (!iso) return "";
  const local = new Date(new Date(iso).getTime() + 9 * 60 * 60 * 1000).toISOString();
  return `${local.slice(0, 10)} ${local.slice(11, 16)}`;
}

/**
 * One CSV field. Text that a spreadsheet would run as a formula (=, +, -, @, tab or carriage return
 * first) gets a leading apostrophe. A phone number cannot call a function, so it only gets a tab,
 * which keeps "+82 …" as text in Excel without showing an apostrophe.
 */
function field(value: string | number) {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) {
    text = /^\+[\d\s().-]+$/.test(text) ? `\t${text}` : `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const COLUMNS: [string, (b: Booking) => string | number][] = [
  ["Mã", (b) => b.reference],
  ["Trạng thái", (b) => statusLabel[b.status]],
  ["Ngày", (b) => b.date],
  ["Giờ", (b) => b.time],
  ["Số khách", (b) => b.guests],
  ["Tên", (b) => b.contact.name],
  ["Email", (b) => b.contact.email],
  ["Điện thoại", (b) => b.contact.phone],
  ["Ngôn ngữ", (b) => languageLabel[b.locale]],
  [
    "Gói",
    (b) =>
      b.quote.lines
        .filter((l) => l.kind === "plan")
        .map((l) => `${l.quantity} × ${l.name}`)
        .join("; "),
  ],
  [
    "Chụp ảnh",
    (b) =>
      b.quote.lines
        .filter((l) => l.kind === "photoshoot")
        .map((l) => `${findPhotoshoot(l.id)?.minutes ?? ""} phút`)
        .join("; "),
  ],
  ["Tổng (yên)", (b) => b.quote.total],
  ["Cọc (yên)", (b) => b.payment?.amount ?? 0],
  ["Cách cọc", (b) => (b.payment ? providerLabel[b.payment.provider] : "")],
  ["Mã thanh toán", (b) => (b.payment && b.payment.provider !== "manual" ? b.payment.reference : "")],
  ["Cọc lúc", (b) => tokyoTime(b.payment?.paidAt)],
  ["Đã thu tại tiệm (yên)", (b) => b.balancePaid?.amount ?? ""],
  ["Cách thu", (b) => (b.balancePaid ? methodLabel[b.balancePaid.method] : "")],
  ["Hoàn cọc (yên)", (b) => b.refund?.amount ?? ""],
  ["Mã hoàn tiền", (b) => b.refund?.reference ?? ""],
  ["Nguồn", (b) => (b.source === "admin" ? "Tạo tại tiệm" : "Đặt online")],
  ["Tạo lúc", (b) => tokyoTime(b.createdAt)],
  ["Đến lúc", (b) => tokyoTime(b.checkedInAt)],
  ["Hoàn tất lúc", (b) => tokyoTime(b.completedAt)],
  ["Huỷ lúc", (b) => tokyoTime(b.cancelledAt)],
  ["Lý do huỷ", (b) => b.cancelReason ?? ""],
  ["Ghi chú của khách", (b) => b.contact.notes],
  ["Ghi chú nội bộ", (b) => b.internalNotes ?? ""],
];

/** Bookings as a CSV file for Excel or Google Sheets: UTF-8 with a byte order mark, CRLF line ends. */
export function bookingsCsv(bookings: Booking[]) {
  const rows = [COLUMNS.map(([name]) => field(name)), ...bookings.map((b) => COLUMNS.map(([, value]) => field(value(b))))];
  return `﻿${rows.map((row) => row.join(",")).join("\r\n")}\r\n`;
}
