"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { LocaleLink } from "@/components/LocaleLink";
import { findPlan, formatYen } from "@/data/pricing";
import { contact as shop } from "@/data/contact";
import { useCatalog } from "@/i18n/catalog";
import { richText, useI18n } from "@/i18n/I18nProvider";
import type { GuestRefund, ManageView } from "@/lib/booking/manage";
import { tokyoToday } from "@/lib/booking/time";
import type { PublicBooking } from "@/lib/booking/types";

import { bookingApi } from "./api";
import { formatDateLong } from "./format";
import { PanelLoading, Spinner } from "./PaymentParts";
import { StepDateTime } from "./StepDateTime";

type Loaded = { view?: ManageView; error?: unknown };

/** Months a booking can move to: all, unless it has a seasonal plan such as yukata. */
function allowedMonths(booking: PublicBooking) {
  let allowed: number[] | null = null;
  for (const line of booking.quote.lines) {
    const months = line.kind === "plan" ? findPlan(line.id)?.seasonalMonths : undefined;
    if (months) allowed = allowed ? allowed.filter((m) => months.includes(m)) : [...months];
  }
  return allowed;
}

/** The page a guest's emailed link opens: their booking, and changing or cancelling it under the 3-day policy. */
export function ManageBooking() {
  const token = useSearchParams().get("token");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const { t } = useI18n();
  const catalog = useCatalog();
  const text = t.booking.manage;

  useEffect(() => {
    if (!token) return;
    let active = true;
    bookingApi
      .manage(token)
      .then((view) => active && setLoaded({ view }))
      .catch((error: unknown) => active && setLoaded({ error: error ?? true }));
    return () => {
      active = false;
    };
  }, [token]);

  if (!token) return <Problem message={text.missingToken} />;
  if (!loaded) return <PanelLoading label={text.loading} />;
  if (!loaded.view) return <Problem message={catalog.error(loaded.error)} />;
  return <Manage token={token} initial={loaded.view} />;
}

function Manage({ token, initial }: { token: string; initial: ManageView }) {
  const { locale, t, f, plural } = useI18n();
  const catalog = useCatalog();
  const text = t.booking.manage;
  const [view, setView] = useState(initial);
  const [mode, setMode] = useState<"idle" | "change" | "cancel">("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string[] | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [today] = useState(() => tokyoToday(new Date()));
  const booking = view.booking;
  const cancelled = booking.status === "cancelled";

  const open = (next: typeof mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setDate(null);
    setTime(null);
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      setMode("idle");
    } catch (e) {
      setError(catalog.error(e));
    } finally {
      setBusy(false);
    }
  };

  const reschedule = () =>
    run(async () => {
      const { view: next } = await bookingApi.manageReschedule(token, date!, time!);
      setView(next);
      setNotice([f(text.changed, { date: formatDateLong(next.booking.date, locale), time: next.booking.time })]);
    });

  const cancel = () =>
    run(async () => {
      const { view: next, refund } = await bookingApi.manageCancel(token);
      setView(next);
      setNotice([text.cancelled, ...refundLines(refund)]);
    });

  const refundLines = (refund: GuestRefund) => {
    if (refund.amount === 0 || refund.status === "none") return [];
    const message = { sent: t.email.refundSent, manual: t.email.refundManual, failed: t.email.refundLater }[refund.status];
    return [f(message, { amount: formatYen(refund.amount) })];
  };

  const deposit = booking.payment?.amount ?? 0;
  const cancelText =
    view.refundIfCancelled > 0
      ? booking.payment?.provider === "manual"
        ? f(t.email.refundManual, { amount: formatYen(view.refundIfCancelled) })
        : f(text.cancelRefund, { amount: formatYen(view.refundIfCancelled) })
      : deposit > 0
        ? text.cancelNoRefund
        : null;
  const sameSlot = date === booking.date && time === booking.time;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-vermilion">{text.eyebrow}</p>
        <h1 className="mt-4 font-display text-[clamp(2.4rem,6vw,4rem)] leading-[0.95] font-medium tracking-[-0.02em]">
          {text.heading}
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-ink-soft">
          {cancelled
            ? text.cancelledNotice
            : view.canChange
              ? f(text.lead, { date: formatDateLong(view.freeUntil, locale) })
              : view.canCancel
                ? text.leadClosed
                : text.noLongerOnline}
        </p>
      </div>

      {notice && (
        <div role="status" className="mt-8 space-y-1 rounded-2xl bg-ink px-6 py-4 text-sm text-paper">
          {notice.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}

      <div className="mt-10 overflow-hidden rounded-[1.75rem] border border-line bg-white/60">
        <div className="flex flex-wrap items-baseline justify-between gap-3 bg-night px-6 py-5 text-paper sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-soft">{t.booking.confirmation.bookingNumber}</p>
          <p className={`font-mono text-2xl tracking-wider ${cancelled ? "line-through opacity-60" : ""}`}>{booking.reference}</p>
        </div>
        <dl className="grid gap-6 px-6 py-7 sm:grid-cols-3 sm:px-8">
          <Detail label={t.booking.confirmation.date} value={formatDateLong(booking.date, locale)} />
          <Detail label={t.booking.confirmation.arriveAt} value={f(t.booking.confirmation.arriveTime, { time: booking.time })} />
          <Detail label={t.booking.confirmation.guests} value={plural(t.booking.confirmation.guestCount, booking.guests)} />
        </dl>
        <ul className="space-y-2 border-t border-line px-6 py-6 text-sm sm:px-8">
          {booking.quote.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-4">
              <span>
                {line.kind === "plan" && <span className="text-ink-soft">{line.quantity} × </span>}
                {catalog.lineName(line)}
              </span>
              <span className="tabular-nums">{formatYen(line.amount)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-2 border-t border-line px-6 py-6 text-sm sm:px-8">
          {booking.payment && (
            <div className="flex justify-between">
              <dt className="text-ink-soft">{t.email.depositPaid}</dt>
              <dd className="tabular-nums">{formatYen(deposit)}</dd>
            </div>
          )}
          {cancelled ? (
            view.refunded !== null &&
            view.refunded > 0 && <p className="font-semibold">{f(text.refundedNotice, { amount: formatYen(view.refunded) })}</p>
          ) : (
            <div className="flex items-baseline justify-between">
              <dt className="font-semibold">{t.booking.confirmation.toPayInStore}</dt>
              <dd className="font-display text-3xl tabular-nums">
                {booking.quote.hasRangePrice
                  ? richText(t.booking.summary.priceFrom, { price: formatYen(booking.quote.balance) }, (part) => (
                      <span className="mx-1 font-sans text-xs text-ink-soft">{part.trim()}</span>
                    ))
                  : formatYen(booking.quote.balance)}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {!cancelled && (view.canChange || view.canCancel) && mode === "idle" && (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {view.canChange && (
            <button
              type="button"
              onClick={() => open("change")}
              className="rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-vermilion"
            >
              {text.changeButton}
            </button>
          )}
          {view.canCancel && (
            <button
              type="button"
              onClick={() => open("cancel")}
              className="rounded-full border border-line px-7 py-3.5 text-sm font-semibold transition-colors hover:border-vermilion hover:text-vermilion"
            >
              {text.cancelButton}
            </button>
          )}
        </div>
      )}

      {mode === "change" && (
        <section aria-label={text.changeTitle} className="mt-10 rounded-[1.75rem] border border-line p-5 sm:p-8">
          <StepDateTime
            today={today}
            guests={booking.guests}
            date={date}
            time={time}
            allowedMonths={allowedMonths(booking)}
            onDate={(d) => {
              setDate(d);
              setTime(null);
            }}
            onTime={setTime}
            title={text.changeTitle}
            intro={text.changeIntro}
          />
          {error && <p className="mt-6 text-sm text-vermilion">{error}</p>}
          <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
            <button type="button" onClick={() => open("idle")} className="rounded-full px-5 py-3 text-sm font-semibold underline decoration-line underline-offset-8">
              {text.keepBooking}
            </button>
            <button
              type="button"
              disabled={!date || !time || sameSlot || busy}
              onClick={reschedule}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-vermilion disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy && <Spinner />}
              {busy
                ? text.changing
                : date && time
                  ? f(text.confirmChange, { date: formatDateLong(date, locale), time })
                  : text.changeButton}
            </button>
          </div>
        </section>
      )}

      {mode === "cancel" && (
        <section aria-label={text.cancelTitle} className="mt-10 rounded-[1.75rem] border border-vermilion/40 p-6 sm:p-8">
          <h2 className="font-display text-3xl">{text.cancelTitle}</h2>
          {cancelText && <p className="mt-3 text-ink-soft">{cancelText}</p>}
          {error && <p className="mt-4 text-sm text-vermilion">{error}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={cancel}
              className="inline-flex items-center gap-2 rounded-full bg-vermilion px-7 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-ink disabled:opacity-50"
            >
              {busy && <Spinner />}
              {busy ? text.cancelling : text.cancelConfirm}
            </button>
            <button type="button" onClick={() => open("idle")} className="rounded-full border border-line px-6 py-3.5 text-sm font-semibold hover:border-ink">
              {text.keepBooking}
            </button>
          </div>
        </section>
      )}

      <div className="mt-10 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center rounded-2xl bg-paper-2 p-6 text-sm">
        <div>
          <p className="font-semibold">{text.contactTitle}</p>
          <p className="mt-1 text-ink-soft">{text.contactBody}</p>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 font-semibold">
          <a href={`mailto:${shop.email}`} className="underline decoration-line underline-offset-8 hover:decoration-ink">
            {shop.email}
          </a>
          <a href={shop.phoneHref} className="underline decoration-line underline-offset-8 hover:decoration-ink">
            {shop.phone}
          </a>
        </div>
      </div>

      <div className="mt-8 text-center">
        <LocaleLink href="/" className="text-sm font-semibold underline decoration-line underline-offset-8 hover:decoration-ink">
          {t.booking.confirmation.backToSite}
        </LocaleLink>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-soft">{label}</dt>
      <dd className="mt-2 font-display text-2xl leading-tight">{value}</dd>
    </div>
  );
}

function Problem({ message }: { message: string }) {
  const { t } = useI18n();
  const text = t.booking.confirmation;
  return (
    <div className="mx-auto max-w-xl rounded-[1.75rem] border border-line p-8 text-center">
      <p className="font-display text-3xl">{text.problem}</p>
      <p className="mt-3 text-ink-soft">{message}</p>
      <div className="mt-6 flex justify-center gap-4 text-sm font-semibold">
        <a href={`mailto:${shop.email}`} className="rounded-full bg-ink px-6 py-3 text-paper">
          {text.emailUs}
        </a>
      </div>
    </div>
  );
}
