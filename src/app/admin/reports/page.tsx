import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClass, Card, ghostButtonClass, inputClass, NoAccess, Problem } from "@/components/admin/ui";
import { formatYen } from "@/data/pricing";
import { languageLabel } from "@/lib/admin/labels";
import type { Report } from "@/lib/admin/report";
import { AdminError } from "@/lib/admin/service";
import { adminService, currentAdmin } from "@/lib/admin/session";
import { addDays, isValidDate, monthDates, tokyoToday } from "@/lib/booking/time";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const monthRange = (month: string) => {
  const dates = monthDates(month);
  return { from: dates[0], to: dates[dates.length - 1] };
};

const percent = (value: number) => `${Math.round(value * 100)}%`;

/** Money, no-shows and where guests come from, for visits in a date range. Owner only. */
export default async function ReportsPage({ searchParams }: Props) {
  const user = await currentAdmin();
  if (!user) return <NoAccess />;
  if (user.role !== "owner") return <Problem>Chỉ chủ tiệm mới xem được báo cáo.</Problem>;

  const params = await searchParams;
  const now = new Date();
  const today = tokyoToday(now);
  const thisMonth = monthRange(today.slice(0, 7));
  const lastMonth = monthRange(addDays(thisMonth.from, -1).slice(0, 7));
  const presets = [
    { label: "Tháng này", ...thisMonth },
    { label: "Tháng trước", ...lastMonth },
    { label: "30 ngày qua", from: addDays(today, -29), to: today },
    { label: "Năm nay", from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` },
  ];
  const pick = (key: string, fallback: string) =>
    typeof params[key] === "string" && isValidDate(params[key] as string) ? (params[key] as string) : fallback;
  const from = pick("from", thisMonth.from);
  const to = pick("to", thisMonth.to);

  let report: Report;
  try {
    report = await adminService().report(user, from, to, now);
  } catch (error) {
    if (error instanceof AdminError) return <Problem>{error.message}</Problem>;
    throw error;
  }
  const { money, visits } = report;
  const query = `from=${from}&to=${to}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Báo cáo</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Tính theo ngày khách đến tiệm, từ {from} đến {to}. Không gồm lịch đang chờ cọc.
          </p>
        </div>
        <a href={`/admin/export?${query}`} className={ghostButtonClass} download>
          Tải CSV
        </a>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <form action="/admin/reports" className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            Từ ngày
            <input type="date" name="from" defaultValue={from} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm">
            Đến ngày
            <input type="date" name="to" defaultValue={to} className={`${inputClass} mt-1`} />
          </label>
          <button className={buttonClass}>Xem</button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <Link
              key={p.label}
              href={`/admin/reports?from=${p.from}&to=${p.to}`}
              aria-current={p.from === from && p.to === to ? "page" : undefined}
              className="rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper"
            >
              {p.label}
            </Link>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Lịch hẹn" value={String(report.bookings)} />
        <Stat label="Khách" value={String(report.guests)} />
        <Stat label="Đã huỷ" value={String(report.cancelled)} />
        <Stat
          label="Tỉ lệ không đến"
          value={visits.noShowRate === null ? "—" : percent(visits.noShowRate)}
          note={`${visits.noShow} / ${visits.done + visits.noShow} lượt đã qua`}
        />
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Tiền">
          <dl className="space-y-1.5 text-sm">
            <Money label="Tiền cọc đã nhận" value={money.depositsTaken} />
            <Money label="Đã hoàn cọc" value={-money.refunded} />
            <Money label="Cọc giữ lại" value={money.depositsKept} />
            <Money label="Đã thu tại tiệm" value={money.balanceCollected} />
            <Money label="Tổng đã thu" value={money.takings} strong />
            <Money label="Còn phải thu tại tiệm" value={money.balanceDue} muted />
          </dl>
          <p className="mt-3 text-xs text-ink-soft">
            Cọc giữ lại gồm cọc của khách không đến và khách huỷ trong vòng 3 ngày. Còn phải thu là phần chưa thu của lịch đã xác
            nhận hoặc khách đang ở tiệm.
          </p>
        </Card>

        <Card title="Lượt đến">
          <dl className="space-y-1.5 text-sm">
            <Row label="Khách đã đến" value={String(visits.done)} />
            <Row label="Khách không đến" value={String(visits.noShow)} />
            <Row label="Đặt online" value={String(report.sources.web)} />
            <Row label="Tạo tại tiệm" value={String(report.sources.admin)} />
          </dl>
          {visits.unmarked > 0 && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {visits.unmarked} lịch hẹn đã qua ngày nhưng chưa được ghi nhận đến hay không đến, nên chưa tính vào tỉ lệ.
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Theo gói (giá niêm yết)">
          <Bars
            rows={report.plans.map((p) => ({ key: p.id, label: p.name, count: p.quantity, value: `${p.quantity} · ${formatYen(p.amount)}` }))}
            empty="Chưa có lịch hẹn."
          />
          {report.photoshoots.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <Bars
                rows={report.photoshoots.map((p) => ({
                  key: p.id,
                  label: p.name.replace(/-minute photoshoot/, " phút chụp ảnh"),
                  count: p.count,
                  value: `${p.count} · ${formatYen(p.amount)}`,
                }))}
              />
            </div>
          )}
        </Card>

        <Card title="Theo ngôn ngữ đặt lịch">
          <Bars
            rows={report.languages.map((l) => ({
              key: l.locale,
              label: languageLabel[l.locale],
              count: l.bookings,
              value: `${l.bookings} lịch · ${l.guests} khách`,
            }))}
            empty="Chưa có lịch hẹn."
          />
        </Card>

        <Card title="Theo quốc gia (từ mã vùng số điện thoại)">
          <Bars
            rows={report.countries.map((c) => ({
              key: c.country,
              label: c.country,
              count: c.bookings,
              value: `${c.bookings} lịch · ${c.guests} khách`,
            }))}
            empty="Chưa có lịch hẹn."
          />
          <p className="mt-3 text-xs text-ink-soft">Chỉ là ước đoán: số điện thoại không có mã vùng (+82, +886…) được xếp vào &quot;Không rõ&quot;.</p>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white/70 px-4 py-3">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-ink-soft">{note}</dd>}
    </div>
  );
}

function Row({ label, value, className = "" }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={`flex justify-between gap-4 ${className}`}>
      <dt className="text-ink-soft">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function Money({ label, value, strong, muted }: { label: string; value: number; strong?: boolean; muted?: boolean }) {
  const text = value < 0 ? `−${formatYen(-value)}` : formatYen(value);
  return (
    <Row
      label={label}
      value={text}
      className={strong ? "border-t border-line pt-1.5 font-semibold [&>dt]:text-ink" : muted ? "text-ink-soft" : ""}
    />
  );
}

/** A list with a bar for each row's share of the largest count. */
function Bars({ rows, empty }: { rows: { key: string; label: string; count: number; value: string }[]; empty?: string }) {
  if (rows.length === 0) return empty ? <p className="text-sm text-ink-soft">{empty}</p> : null;
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <ul className="space-y-2.5 text-sm">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex justify-between gap-3">
            <span>{row.label}</span>
            <span className="text-ink-soft tabular-nums">{row.value}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden>
            <div className="h-full rounded-full bg-gold" style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
