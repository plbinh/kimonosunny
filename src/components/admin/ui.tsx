import Link from "next/link";
import type { ReactNode } from "react";

import { formatYen } from "@/data/pricing";
import { languageLabel, statusLabel } from "@/lib/admin/labels";
import type { Booking, BookingStatus } from "@/lib/booking/types";

const STATUS_STYLE: Record<BookingStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  confirmed: "bg-sky-100 text-sky-900",
  checked_in: "bg-emerald-100 text-emerald-900",
  completed: "bg-stone-200 text-stone-700",
  no_show: "bg-rose-100 text-rose-900",
  cancelled: "bg-stone-100 text-stone-500 line-through",
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>
      {statusLabel[status]}
    </span>
  );
}

export function Card({ title, children, className = "", aside }: { title?: string; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section className={`rounded-2xl border border-line bg-white/70 p-4 md:p-5 ${className}`}>
      {title && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-ink-soft uppercase">{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}

const fieldClass = "rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-ink disabled:opacity-60";
export const inputClass = `w-full ${fieldClass}`;
/** For short numbers: give the width yourself (w-16, w-28…). */
export const numberClass = `${fieldClass} text-center tabular-nums`;
export const buttonClass =
  "inline-flex items-center justify-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-vermilion disabled:opacity-50";
export const ghostButtonClass =
  "inline-flex items-center justify-center rounded-full border border-line px-4 py-2 text-sm font-semibold transition-colors hover:border-ink disabled:opacity-50";

/** One booking in a list: who, how many, what, and its state. */
export function BookingRow({ booking, showDate = false }: { booking: Booking; showDate?: boolean }) {
  const plans = booking.quote.lines
    .filter((l) => l.kind === "plan")
    .map((l) => `${l.quantity} × ${l.name}`)
    .join(", ");
  const photo = booking.quote.lines.some((l) => l.kind === "photoshoot");
  return (
    <Link
      href={`/admin/bookings/${booking.id}`}
      className="block rounded-xl border border-line bg-white px-3 py-2.5 transition-colors hover:border-ink"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold">{booking.contact.name}</span>
        <span className="text-sm text-ink-soft">{booking.guests} khách</span>
        <StatusBadge status={booking.status} />
        {booking.source === "admin" && <span className="text-xs text-ink-soft">Tạo tại tiệm</span>}
        <span className="ml-auto font-mono text-xs text-ink-soft">{booking.reference}</span>
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        {showDate && <span className="font-medium text-ink">{booking.date} {booking.time} · </span>}
        {plans}
        {photo && " · có chụp ảnh"} · {languageLabel[booking.locale]}
        {booking.status !== "cancelled" && booking.status !== "completed" && ` · còn thu ${formatYen(booking.quote.balance)}`}
      </p>
      {(booking.contact.notes || booking.internalNotes) && (
        <p className="mt-1 line-clamp-1 text-xs text-ink-soft">✎ {booking.internalNotes || booking.contact.notes}</p>
      )}
    </Link>
  );
}

export function NoAccess() {
  return (
    <div className="mx-auto mt-24 max-w-md rounded-2xl border border-line bg-white p-8 text-center">
      <p className="text-lg font-semibold">Bạn chưa có quyền vào trang quản trị</p>
      <p className="mt-3 text-sm text-ink-soft">
        Trang này được bảo vệ bằng Cloudflare Access. Hãy đăng nhập bằng email đã được tiệm cho phép, rồi tải lại trang.
      </p>
      <Link href="/" className={`${buttonClass} mt-6`}>
        Về trang chủ
      </Link>
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-vermilion/10 px-4 py-3 text-sm text-vermilion">{children}</p>;
}
