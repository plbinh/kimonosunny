import Link from "next/link";

import { ghostButtonClass, NoAccess, Problem } from "@/components/admin/ui";
import { mondayIndex, monthTitle, shiftMonth } from "@/lib/admin/format";
import { adminService, currentAdmin, kimonoService } from "@/lib/admin/session";
import { tokyoToday } from "@/lib/booking/time";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** A month at a glance: bookings and how full each day is. */
export default async function CalendarPage({ searchParams }: Props) {
  if (!(await currentAdmin())) return <NoAccess />;
  const params = await searchParams;
  const now = new Date();
  const today = tokyoToday(now);
  const month = typeof params.month === "string" && /^\d{4}-\d{2}$/.test(params.month) ? params.month : today.slice(0, 7);

  let days;
  let short: Set<string>;
  try {
    const [summaries, shortages] = await Promise.all([adminService().month(month, now), kimonoService().monthShortages(month, now)]);
    days = summaries;
    short = new Set(shortages);
  } catch (error) {
    return <Problem>{(error as Error).message}</Problem>;
  }
  const totals = days.reduce((sum, d) => ({ bookings: sum.bookings + d.bookings, guests: sum.guests + d.guests }), {
    bookings: 0,
    guests: 0,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold capitalize">{monthTitle(month)}</h1>
          <p className="text-sm text-ink-soft">
            {totals.bookings} lịch hẹn · {totals.guests} khách
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/admin/calendar?month=${shiftMonth(month, -1)}`} className={ghostButtonClass} aria-label="Tháng trước">
            ←
          </Link>
          <Link href="/admin/calendar" className={ghostButtonClass}>
            Tháng này
          </Link>
          <Link href={`/admin/calendar?month=${shiftMonth(month, 1)}`} className={ghostButtonClass} aria-label="Tháng sau">
            →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-ink-soft" aria-hidden>
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: mondayIndex(days[0].date) }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {days.map((day) => {
          const fill = day.capacity ? day.guests / day.capacity : 0;
          return (
            <Link
              key={day.date}
              href={`/admin?date=${day.date}`}
              aria-label={`${day.date}: ${day.closed ? "nghỉ" : `${day.bookings} lịch hẹn, ${day.guests} khách`}`}
              className={`flex min-h-20 flex-col rounded-xl border p-1.5 text-left transition-colors hover:border-ink sm:min-h-24 sm:p-2 ${
                day.date === today ? "border-ink" : "border-line"
              } ${day.closed ? "bg-paper-2/60" : "bg-white/70"} ${day.date < today ? "opacity-60" : ""}`}
            >
              <span className="text-sm font-semibold">{Number(day.date.slice(8))}</span>
              {day.closed ? (
                <span className="mt-auto text-xs text-ink-soft">Nghỉ</span>
              ) : (
                <span className="mt-auto space-y-1">
                  {day.bookings > 0 && (
                    <span className="block text-[0.7rem] leading-tight sm:text-xs">
                      {day.bookings} lịch · {day.guests} khách
                    </span>
                  )}
                  {short.has(day.date) && (
                    <span className="block text-[0.7rem] leading-tight font-semibold text-vermilion sm:text-xs">Thiếu kimono</span>
                  )}
                  <span className="block h-1 overflow-hidden rounded-full bg-paper-2" aria-hidden>
                    <span
                      className={`block h-full ${fill > 0.8 ? "bg-vermilion" : "bg-gold"}`}
                      style={{ width: `${Math.min(100, fill * 100)}%` }}
                    />
                  </span>
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <p className="text-xs text-ink-soft">
        Thanh màu là tỉ lệ khách trên sức chứa của cả ngày. &quot;Thiếu kimono&quot;: một gói có nhiều khách hơn số bộ dùng được. Bấm vào
        một ngày để xem chi tiết.
      </p>
    </div>
  );
}
