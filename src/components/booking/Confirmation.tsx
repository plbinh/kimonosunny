"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { contact as shop } from "@/data/site";
import { formatYen } from "@/data/pricing";
import { tokyoEpoch } from "@/lib/booking/time";
import type { PublicBooking } from "@/lib/booking/types";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

import { bookingApi } from "./api";
import { formatDateLong } from "./format";
import { PanelLoading } from "./PaymentParts";

type State = { booking?: PublicBooking; error?: string };

export function Confirmation() {
  const params = useSearchParams();
  const id = params.get("id");
  const paymentIntent = params.get("payment_intent");
  const [state, setState] = useState<State | null>(null);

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
        if (active) setState({ error: (error as Error).message });
      }
    })();
    return () => {
      active = false;
    };
  }, [id, paymentIntent]);

  if (!id) return <Problem message="This link is missing its booking number." />;
  if (!state) return <PanelLoading label="Loading your booking…" />;
  if (state.error || !state.booking) return <Problem message={state.error ?? "We could not find this booking."} />;
  if (state.booking.status !== "confirmed") {
    return <Problem message="We have not received your deposit for this booking yet, so it is not confirmed." retry />;
  }
  return <Confirmed booking={state.booking} />;
}

function Confirmed({ booking }: { booking: PublicBooking }) {
  const root = useRef<HTMLDivElement>(null);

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
      ? "PayPal"
      : booking.payment?.provider === "stripe"
        ? "card"
        : booking.payment?.reference.includes("paypal")
          ? "PayPal (demo)"
          : "card (demo)";

  return (
    <div ref={root} className="mx-auto max-w-3xl">
      <div className="flex flex-col items-center text-center">
        <span data-check-circle className="flex size-20 items-center justify-center rounded-full bg-ink text-paper">
          <svg aria-hidden viewBox="0 0 24 24" className="size-9 fill-none stroke-current stroke-[2.5]">
            <path data-check-path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="40" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <p data-confirm-fade className="mt-8 text-xs font-semibold uppercase tracking-[0.25em] text-vermilion">
          Booking confirmed <span className="font-jp tracking-[0.2em]">ご予約確定</span>
        </p>
        <h1
          data-confirm-fade
          className="mt-4 font-display text-[clamp(2.6rem,7vw,4.5rem)] leading-[0.95] font-medium tracking-[-0.02em]"
        >
          See you in Asakusa, {booking.contact.name.split(" ")[0]}
        </h1>
        <p data-confirm-fade className="mt-5 max-w-lg text-ink-soft">
          Your deposit is paid and your time is reserved. Please show your booking number when you arrive.
        </p>
      </div>

      <div data-confirm-fade className="mt-12 overflow-hidden rounded-[1.75rem] border border-line bg-white/60">
        <div className="flex flex-wrap items-baseline justify-between gap-3 bg-night px-6 py-5 text-paper sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-soft">Booking number</p>
          <p className="font-mono text-2xl tracking-wider">{booking.reference}</p>
        </div>
        <dl className="grid gap-6 px-6 py-7 sm:grid-cols-3 sm:px-8">
          <Detail label="Date" value={formatDateLong(booking.date)} />
          <Detail label="Arrive at" value={`${booking.time} (Japan time)`} />
          <Detail label="Guests" value={String(booking.guests)} />
        </dl>
        <ul className="space-y-2 border-t border-line px-6 py-6 text-sm sm:px-8">
          {booking.quote.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-4">
              <span>
                {line.kind === "plan" && <span className="text-ink-soft">{line.quantity} × </span>}
                {line.name}
              </span>
              <span className="tabular-nums">{formatYen(line.amount)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-2 border-t border-line px-6 py-6 text-sm sm:px-8">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Deposit paid by {paidWith}</dt>
            <dd className="tabular-nums">{formatYen(booking.payment?.amount ?? booking.quote.deposit)}</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="font-semibold">To pay in store</dt>
            <dd className="font-display text-3xl tabular-nums">
              {booking.quote.hasRangePrice && <span className="mr-1 font-sans text-xs text-ink-soft">from</span>}
              {formatYen(booking.quote.balance)}
            </dd>
          </div>
        </dl>
      </div>

      <div data-confirm-fade className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-paper-2 p-6 text-sm">
          <p className="font-semibold">Where to come</p>
          <p className="mt-2 text-ink-soft">{shop.address}</p>
          <a
            href={shop.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block font-semibold underline decoration-line underline-offset-8 hover:decoration-ink"
          >
            Open in Google Maps →
          </a>
        </div>
        <div className="rounded-2xl bg-paper-2 p-6 text-sm">
          <p className="font-semibold">Before you come</p>
          <p className="mt-2 text-ink-soft">
            Please arrive on time so we have enough time for dressing and hair. Bring your booking number, and pay
            the balance in store.
          </p>
        </div>
      </div>

      <div data-confirm-fade className="mt-10 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => downloadCalendar(booking)}
          className="rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-vermilion"
        >
          Add to calendar
        </button>
        <Link href="/" className="rounded-full px-5 py-3.5 text-sm font-semibold underline decoration-line underline-offset-8 hover:decoration-ink">
          Back to the website
        </Link>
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
  return (
    <div className="mx-auto max-w-xl rounded-[1.75rem] border border-line p-8 text-center">
      <p className="font-display text-3xl">Something is not right</p>
      <p className="mt-3 text-ink-soft">{message}</p>
      <div className="mt-6 flex justify-center gap-4 text-sm font-semibold">
        {retry && (
          <Link href="/book" className="rounded-full bg-ink px-6 py-3 text-paper">
            Start a new booking
          </Link>
        )}
        <a href={`mailto:${shop.email}`} className="rounded-full px-4 py-3 underline decoration-line underline-offset-8">
          Email us
        </a>
      </div>
    </div>
  );
}

function downloadCalendar(booking: PublicBooking) {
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
    `SUMMARY:${escape(`Kimono rental at Sunny (${booking.reference})`)}`,
    `LOCATION:${escape(shop.address)}`,
    `DESCRIPTION:${escape(`Booking ${booking.reference}. Balance to pay in store: ${formatYen(booking.quote.balance)}.`)}`,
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
