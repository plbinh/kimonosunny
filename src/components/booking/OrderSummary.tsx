"use client";

import { formatYen } from "@/data/pricing";
import { useCatalog } from "@/i18n/catalog";
import { useI18n } from "@/i18n/I18nProvider";
import { bookingConfig } from "@/lib/booking/config";
import type { Quote } from "@/lib/booking/types";

import { formatDateShort } from "./format";

type Props = {
  quote: Quote | null;
  date: string | null;
  time: string | null;
  reference?: string;
};

export function OrderSummary({ quote, date, time, reference }: Props) {
  const { locale, t, f } = useI18n();
  const catalog = useCatalog();
  const text = t.booking.summary;
  return (
    <div className="rounded-[1.75rem] bg-night p-6 text-paper sm:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-soft">{text.title}</p>
        {reference && <p className="font-mono text-xs text-paper/60">{reference}</p>}
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 border-b border-paper/10 pb-5 text-sm">
        <div>
          <dt className="text-paper/50">{text.date}</dt>
          <dd className="mt-1 font-semibold">{date ? formatDateShort(date, locale) : "—"}</dd>
        </div>
        <div>
          <dt className="text-paper/50">{text.time}</dt>
          <dd className="mt-1 font-semibold">{time ?? "—"}</dd>
        </div>
      </dl>

      {quote ? (
        <>
          <ul className="space-y-3 border-b border-paper/10 py-5 text-sm">
            {quote.lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-4">
                <span>
                  {line.kind === "plan" && <span className="text-paper/60">{line.quantity} × </span>}
                  {catalog.lineName(line)}
                </span>
                <span className="shrink-0 tabular-nums">
                  {line.fromPrice ? f(text.priceFrom, { price: formatYen(line.amount) }) : formatYen(line.amount)}
                </span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 pt-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-paper/60">{quote.hasRangePrice ? text.totalFrom : text.total}</dt>
              <dd className="tabular-nums">{formatYen(quote.total)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-paper/60">{text.payInStore}</dt>
              <dd className="tabular-nums">{formatYen(quote.balance)}</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-paper/10 pt-4">
              <dt className="font-semibold">{f(text.depositToday, { rate: Math.round(bookingConfig.depositRate * 100) })}</dt>
              <dd className="font-display text-3xl text-gold-soft tabular-nums">{formatYen(quote.deposit)}</dd>
            </div>
          </dl>
          {quote.hasRangePrice && (
            <p className="mt-4 text-xs text-paper/50">
              {text.rangeNote}
            </p>
          )}
        </>
      ) : (
        <p className="py-6 text-sm text-paper/60">{text.empty}</p>
      )}
    </div>
  );
}
