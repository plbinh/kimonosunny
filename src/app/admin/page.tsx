import Link from "next/link";

import { ActionForm } from "@/components/admin/ActionForm";
import { BookingRow, Card, ghostButtonClass, inputClass, NoAccess, Problem } from "@/components/admin/ui";
import { formatYen } from "@/data/pricing";
import { dayTitle } from "@/lib/admin/format";
import { planName } from "@/components/admin/kimono";
import { adminService, currentAdmin, kimonoService } from "@/lib/admin/session";
import { addDays, isValidDate, tokyoToday } from "@/lib/booking/time";

import { remindersAction } from "./actions";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The day at the shop: each slot's load and its bookings, plus search across all bookings. */
export default async function TodayPage({ searchParams }: Props) {
  const user = await currentAdmin();
  if (!user) return <NoAccess />;
  const params = await searchParams;
  const now = new Date();
  const today = tokyoToday(now);
  const date = typeof params.date === "string" && isValidDate(params.date) ? params.date : today;
  const query = typeof params.q === "string" ? params.q.trim() : "";

  let admin;
  try {
    admin = adminService();
  } catch (error) {
    return <Problem>{(error as Error).message}</Problem>;
  }

  const [day, found, alerts, kimonos] = await Promise.all([
    admin.day(date, now),
    query ? admin.search(query) : Promise.resolve(null),
    user.role === "owner" ? admin.openPaymentAlerts() : Promise.resolve(0),
    kimonoService().dayDemand(date, now),
  ]);
  const active = day.bookings.filter((b) => b.status !== "cancelled");
  const cancelled = day.bookings.filter((b) => b.status === "cancelled");
  const stats = [
    ["Lịch hẹn", String(active.length)],
    ["Khách", String(active.reduce((sum, b) => sum + b.guests, 0))],
    ["Đã đến", String(active.filter((b) => b.status === "checked_in" || b.status === "completed").length)],
    [
      "Còn phải thu",
      formatYen(
        active.filter((b) => b.status === "confirmed" || b.status === "checked_in").reduce((sum, b) => sum + b.quote.balance, 0),
      ),
    ],
  ];

  return (
    <div className="space-y-6">
      {alerts > 0 && (
        <Link
          href="/admin/payments"
          className="block rounded-2xl border border-vermilion/40 bg-vermilion/10 px-4 py-3 text-sm font-medium text-vermilion hover:border-vermilion"
        >
          Có {alerts} khoản thanh toán cần xử lý →
        </Link>
      )}

      <form action="/admin" className="flex gap-2">
        <input
          name="q"
          defaultValue={query}
          placeholder="Tìm theo mã, tên, email hoặc số điện thoại"
          className={inputClass}
          aria-label="Tìm lịch hẹn"
        />
        <button className={ghostButtonClass}>Tìm</button>
      </form>

      {found && (
        <Card title={`Kết quả tìm "${query}"`} aside={<Link href={`/admin?date=${date}`} className="text-sm underline">Đóng</Link>}>
          {found.length === 0 ? (
            <p className="text-sm text-ink-soft">Không tìm thấy lịch hẹn nào.</p>
          ) : (
            <div className="space-y-2">
              {found.map((b) => (
                <BookingRow key={b.id} booking={b} showDate />
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-ink-soft">{date === today ? "Hôm nay" : date < today ? "Ngày đã qua" : "Ngày sắp tới"}</p>
          <h1 className="text-2xl font-bold capitalize">{dayTitle(date)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/admin?date=${addDays(date, -1)}`} className={ghostButtonClass} aria-label="Ngày trước">
            ←
          </Link>
          {date !== today && (
            <Link href="/admin" className={ghostButtonClass}>
              Hôm nay
            </Link>
          )}
          <Link href={`/admin?date=${addDays(date, 1)}`} className={ghostButtonClass} aria-label="Ngày sau">
            →
          </Link>
          <form action="/admin" className="flex gap-2">
            <input type="date" name="date" defaultValue={date} className={inputClass} aria-label="Chọn ngày" />
            <button className={ghostButtonClass}>Xem</button>
          </form>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white/70 px-4 py-3">
            <dt className="text-xs text-ink-soft">{label}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <Card title="Theo khung giờ">
        <ol className="divide-y divide-line">
          {day.slots.map((slot) => {
            const bookings = active.filter((b) => b.time === slot.time);
            const full = slot.capacity > 0 && slot.held >= slot.capacity;
            return (
              <li key={slot.time} className="grid gap-2 py-3 md:grid-cols-[7rem_1fr] md:gap-4">
                <div>
                  <p className="font-semibold tabular-nums">{slot.time}</p>
                  {slot.capacity === 0 ? (
                    <p className="text-xs text-ink-soft">Đóng</p>
                  ) : (
                    <>
                      <p className={`text-xs ${full ? "text-vermilion" : "text-ink-soft"}`}>
                        {slot.held}/{slot.capacity} khách
                      </p>
                      <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-paper-2" aria-hidden>
                        <div
                          className={`h-full ${full ? "bg-vermilion" : "bg-gold"}`}
                          style={{ width: `${Math.min(100, (slot.held / slot.capacity) * 100)}%` }}
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="space-y-2">
                  {bookings.length === 0 ? (
                    <p className="pt-0.5 text-sm text-ink-soft/70">—</p>
                  ) : (
                    bookings.map((b) => <BookingRow key={b.id} booking={b} />)
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      {kimonos.length > 0 && (
        <Card title="Kimono trong ngày" aside={<Link href="/admin/kimonos" className="text-sm underline">Xem kho</Link>}>
          <ul className="divide-y divide-line text-sm">
            {kimonos.map((row) => (
              <li key={row.planId} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
                <span className={row.short ? "font-semibold text-vermilion" : "font-medium"}>{planName(row.planId)}</span>
                <span className={`tabular-nums ${row.short ? "text-vermilion" : "text-ink-soft"}`}>
                  {row.registered
                    ? `${row.booked} khách · ${row.usable} bộ dùng được · ${row.ready} sẵn sàng ngay${row.short ? " · THIẾU" : ""}`
                    : `${row.booked} khách · chưa nhập kho`}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-soft">Bộ dùng được gồm bộ sẵn sàng, đang cho thuê và đang giặt; không tính bộ cần sửa.</p>
        </Card>
      )}

      {cancelled.length > 0 && (
        <Card title="Đã huỷ">
          <div className="space-y-2">
            {cancelled.map((b) => (
              <BookingRow key={b.id} booking={b} />
            ))}
          </div>
        </Card>
      )}

      <Card title="Email nhắc lịch">
        <p className="text-sm text-ink-soft">
          Mỗi sáng 9:00 hệ thống tự gửi email nhắc cho khách có lịch hẹn ngày mai. Bấm nút dưới đây để gửi ngay (khách đã nhận
          sẽ không bị gửi lại).
        </p>
        <ActionForm action={remindersAction} className="mt-3">
          <button className={ghostButtonClass}>Gửi nhắc lịch cho ngày mai</button>
        </ActionForm>
      </Card>
    </div>
  );
}
