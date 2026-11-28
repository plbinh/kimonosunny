"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Accent } from "@/components/Accent";
import { LocaleLink } from "@/components/LocaleLink";
import { formatYen } from "@/data/pricing";
import { contact as shop } from "@/data/site";
import type { Locale } from "@/i18n/config";
import { useCatalog, type Dictionary } from "@/i18n/catalog";
import { richText, useI18n } from "@/i18n/I18nProvider";
import { interpolate } from "@/i18n/text";
import { tokyoEpoch } from "@/lib/booking/time";
import type { PublicBooking } from "@/lib/booking/types";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

import { bookingApi } from "./api";
import { formatDateLong } from "./format";
import { PanelLoading } from "./PaymentParts";

type State = { booking?: PublicBooking; error?: unknown };

export function Confirmation() {
  const params = useSearchParams();
  const id = params.get("id");
  const paymentIntent = params.get("payment_intent");
  const [state, setState] = useState<State | null>(null);
  const { t } = useI18n();
  const catalog = useCatalog();
  const text = t.booking.confirmation;

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      try {
        let booking = await bookingApi.get(id);
        if (booking.status === "pending" && paymentIntent) {
          booking = await bookingApi.stripeConfirm(id, paymentIntent);
        }
        if (active) setState({ booking });
      } catch (error) {
        if (active) setState({ error: error ?? true });
      }
    })();
    return () => {
      active = false;
    };
  }, [id, paymentIntent]);

  if (!id) return <Problem message={text.missingId} />;
  if (!state) return <PanelLoading label={text.loading} />;
  if (state.error || !state.booking) return <Problem message={state.error ? catalog.error(state.error) : t.booking.errors.not_found} />;
  if (state.booking.status === "cancelled") return <Problem message={text.cancelled} retry />;
  if (state.booking.status !== "confirmed") {
    return <Problem message={text.notPaid} retry />;
  }
  return <Confirmed booking={state.booking} />;
}

function Confirmed({ booking }: { booking: PublicBooking }) {
  const root = useRef<HTMLDivElement>(null);
  const { locale, t, f, plural } = useI18n();
  const catalog = useCatalog();
  const text = t.booking.confirmation;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap
          .timeline({ defaults: { ease: "expo.out" } })
          .from("[data-check-circle]", { scale: 0, duration: 0.8, ease: "back.out(1.8)" })
          .from("[data-check-path]", { strokeDashoffset: 40, duration: 0.6 }, "-=0.35")
          .from("[data-confirm-fade]", { y: 24, autoAlpha: 0, duration: 0.9, stagger: 0.08 }, "-=0.4");
      });
    },
    { scope: root },
  );

  const paidWith =
    booking.payment?.provider === "paypal"
      ? text.paidPaypal
      : booking.payment?.provider === "stripe"
        ? text.paidCard
        : booking.payment?.reference.includes("paypal")
          ? text.paidPaypalDemo
          : text.paidCardDemo;
  const name = text.headingName === "full" ? booking.contact.name : booking.contact.name.split(" ")[0];
  const address = locale === "ja" ? shop.addressJa : shop.address;

  return (
    <div ref={root} className="mx-auto max-w-3xl">
      <div className="flex flex-col items-center text-center">
        <span data-check-circle className="flex size-20 items-center justify-center rounded-full bg-ink text-paper">
          <svg aria-hidden viewBox="0 0 24 24" className="size-9 fill-none stroke-current stroke-[2.5]">
            <path data-check-path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="40" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <p data-confirm-fade className="mt-8 text-xs font-semibold uppercase tracking-[0.25em] text-vermilion">
          {text.eyebrow} <Accent>{text.eyebrowAccent}</Accent>
        </p>
        <h1
          data-confirm-fade
          className="mt-4 font-display text-[clamp(2.6rem,7vw,4.5rem)] leading-[0.95] font-medium tracking-[-0.02em]"
        >
          {f(text.heading, { name })}
        </h1>
        <p data-confirm-fade className="mt-5 max-w-lg text-ink-soft">
          {text.lead}
        </p>
        <p data-confirm-fade className="mt-2 max-w-lg text-sm text-ink-soft">
          {text.manageHint}
        </p>
      </div>

      <div data-confirm-fade className="mt-12 overflow-hidden rounded-[1.75rem] border border-line bg-white/60">
        <div className="flex flex-wrap items-baseline justify-between gap-3 bg-night px-6 py-5 text-paper sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-soft">{text.bookingNumber}</p>
          <p className="font-mono text-2xl tracking-wider">{booking.reference}</p>
        </div>
        <dl className="grid gap-6 px-6 py-7 sm:grid-cols-3 sm:px-8">
          <Detail label={text.date} value={formatDateLong(booking.date, locale)} />
          <Detail label={text.arriveAt} value={f(text.arriveTime, { time: booking.time })} />
          <Detail label={text.guests} value={plural(text.guestCount, booking.guests)} />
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
          <div className="flex justify-between">
            <dt className="text-ink-soft">{f(text.paidBy, { method: paidWith })}</dt>
            <dd className="tabular-nums">{formatYen(booking.payment?.amount ?? booking.quote.deposit)}</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="font-semibold">{text.toPayInStore}</dt>
            <dd className="font-display text-3xl tabular-nums">
              {booking.quote.hasRangePrice
                ? richText(t.booking.summary.priceFrom, { price: formatYen(booking.quote.balance) }, (part) => (
                    <span className="mx-1 font-sans text-xs text-ink-soft">{part.trim()}</span>
                  ))
                : formatYen(booking.quote.balance)}
            </dd>
          </div>
        </dl>
      </div>

      <div data-confirm-fade className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-paper-2 p-6 text-sm">
          <p className="font-semibold">{text.whereTitle}</p>
          <p className="mt-2 text-ink-soft">{address}</p>
          <a
            href={shop.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block font-semibold underline decoration-line underline-offset-8 hover:decoration-ink"
          >
            {t.common.openInMaps}
          </a>
        </div>
        <div className="rounded-2xl bg-paper-2 p-6 text-sm">
          <p className="font-semibold">{text.beforeTitle}</p>
          <p className="mt-2 text-ink-soft">{text.beforeBody}</p>
        </div>
      </div>

      <div data-confirm-fade className="mt-10 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => downloadCalendar(booking, text, locale)}
          className="rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-vermilion"
        >
          {text.addToCalendar}
        </button>
        <LocaleLink
          href="/"
          className="rounded-full px-5 py-3.5 text-sm font-semibold underline decoration-line underline-offset-8 hover:decoration-ink"
        >
          {text.backToSite}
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

function Problem({ message, retry }: { message: string; retry?: boolean }) {
  const { t } = useI18n();
  const text = t.booking.confirmation;
  return (
    <div className="mx-auto max-w-xl rounded-[1.75rem] border border-line p-8 text-center">
      <p className="font-display text-3xl">{text.problem}</p>
      <p className="mt-3 text-ink-soft">{message}</p>
      <div className="mt-6 flex justify-center gap-4 text-sm font-semibold">
        {retry && (
          <LocaleLink href="/book" className="rounded-full bg-ink px-6 py-3 text-paper">
            {text.startAgain}
          </LocaleLink>
        )}
        <a href={`mailto:${shop.email}`} className="rounded-full px-4 py-3 underline decoration-line underline-offset-8">
          {text.emailUs}
        </a>
      </div>
    </div>
  );
}

function downloadCalendar(booking: PublicBooking, text: Dictionary["booking"]["confirmation"], locale: Locale) {
  const vars = { reference: booking.reference, balance: formatYen(booking.quote.balance) };
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = tokyoEpoch(booking.date, booking.time);
  const escape = (s: string) => s.replace(/[,;\\]/g, (c) => `\\${c}`);
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sunny Kimono Rental//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${booking.reference}@kimono-rentals.com`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start + 2 * 60 * 60 * 1000)}`,
    `SUMMARY:${escape(interpolate(text.calendarTitle, vars))}`,
    `LOCATION:${escape(locale === "ja" ? shop.addressJa : shop.address)}`,
    `DESCRIPTION:${escape(interpolate(text.calendarDescription, vars))}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `sunny-kimono-${booking.reference}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}
