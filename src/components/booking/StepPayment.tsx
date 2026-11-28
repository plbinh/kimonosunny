"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { formatYen } from "@/data/pricing";
import { useCatalog } from "@/i18n/catalog";
import { richText, useI18n } from "@/i18n/I18nProvider";
import type { PublicBooking } from "@/lib/booking/types";
import type { PaymentClientConfig } from "@/lib/payments/config";

import { bookingApi } from "./api";
import { formatCountdown } from "./format";
import { PanelLoading, PayButton, PaymentError } from "./PaymentParts";
import { StepTitle } from "./StepPlans";

function Loading({ provider }: { provider: "card" | "paypal" }) {
  const { t } = useI18n();
  return <PanelLoading label={provider === "card" ? t.booking.payment.loadingCard : t.booking.payment.loadingPaypal} />;
}

const StripeCheckout = dynamic(() => import("./StripeCheckout"), {
  ssr: false,
  loading: () => <Loading provider="card" />,
});

const PayPalCheckout = dynamic(() => import("./PayPalCheckout"), {
  ssr: false,
  loading: () => <Loading provider="paypal" />,
});

type Method = "stripe" | "paypal";

type Props = {
  booking: PublicBooking;
  payments: PaymentClientConfig;
  onPaid: (booking: PublicBooking) => void;
};

export function StepPayment({ booking, payments, onPaid }: Props) {
  const [method, setMethod] = useState<Method>("stripe");
  const remaining = useCountdown(booking.holdExpiresAt);
  const { t, f } = useI18n();
  const text = t.booking.payment;
  const methods: { id: Method; label: string; detail: string }[] = [
    { id: "stripe", label: text.card, detail: text.cardDetail },
    { id: "paypal", label: text.paypal, detail: text.paypalDetail },
  ];

  return (
    <div className="space-y-8">
      <StepTitle
        title={text.title}
        intro={f(text.intro, { deposit: formatYen(booking.quote.deposit), balance: formatYen(booking.quote.balance) })}
      />

      <p
        role="timer"
        aria-live="off"
        className={`flex items-center gap-3 rounded-2xl px-5 py-3 text-sm ${
          remaining > 0 ? "bg-paper-2" : "bg-vermilion/10 text-vermilion"
        }`}
      >
        <span aria-hidden className={`size-2 rounded-full ${remaining > 0 ? "animate-pulse bg-gold" : "bg-vermilion"}`} />
        {remaining > 0 ? (
          <span>
            {richText(text.holding, {
              time: booking.time,
              countdown: <strong className="tabular-nums">{formatCountdown(remaining)}</strong>,
            })}
          </span>
        ) : (
          <span>{text.holdEnded}</span>
        )}
      </p>

      <div role="radiogroup" aria-label={text.methodLabel} className="grid gap-3 sm:grid-cols-2">
        {methods.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={method === m.id}
            onClick={() => setMethod(m.id)}
            className="rounded-2xl border border-line px-5 py-4 text-left transition-colors duration-300 hover:border-ink aria-checked:border-ink aria-checked:bg-white/70 aria-checked:shadow-[inset_0_0_0_1px_var(--color-ink)]"
          >
            <span className="block font-display text-2xl">{m.label}</span>
            <span className="text-xs text-ink-soft">{m.detail}</span>
          </button>
        ))}
      </div>

      <div className="rounded-[1.5rem] border border-line bg-white/50 p-5 sm:p-7">
        {method === "stripe" &&
          (payments.stripe.mode === "live" && payments.stripe.publishableKey ? (
            <StripeCheckout publishableKey={payments.stripe.publishableKey} booking={booking} onPaid={onPaid} />
          ) : (
            <DemoPayment method="stripe" booking={booking} onPaid={onPaid} />
          ))}
        {method === "paypal" &&
          (payments.paypal.mode === "live" && payments.paypal.clientId ? (
            <PayPalCheckout
              clientId={payments.paypal.clientId}
              environment={payments.paypal.environment}
              booking={booking}
              onPaid={onPaid}
            />
          ) : (
            <DemoPayment method="paypal" booking={booking} onPaid={onPaid} />
          ))}
      </div>

      <p className="flex items-center gap-2 text-xs text-ink-soft">
        <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        {f(text.processedBy, { provider: method === "stripe" ? "Stripe" : "PayPal" })}
      </p>
    </div>
  );
}

function useCountdown(until: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return new Date(until).getTime() - now;
}

function DemoPayment({ method, booking, onPaid }: { method: Method; booking: PublicBooking; onPaid: Props["onPaid"] }) {
  const [busy, setBusy] = useState<"success" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { t, f } = useI18n();
  const catalog = useCatalog();
  const text = t.booking.payment;
  const amount = formatYen(booking.quote.deposit);

  const run = async (outcome: "success" | "decline") => {
    setBusy(outcome);
    setError(null);
    try {
      onPaid(await bookingApi.demoPay(booking.id, method, outcome));
    } catch (e) {
      setError(catalog.error(e));
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl bg-gold/15 px-4 py-3 text-sm">
        <span className="mt-0.5 shrink-0 rounded-full bg-gold px-2 py-0.5 text-[0.65rem] font-bold tracking-wider whitespace-nowrap text-night uppercase">
          {text.demoBadge}
        </span>
        <p>
          {f(text.demoNotice, {
            method: method === "stripe" ? text.card : text.paypal,
            fields: method === "stripe" ? text.demoCardFields : text.demoPaypalFields,
          })}
        </p>
      </div>
      {method === "stripe" ? (
        <div aria-hidden className="grid grid-cols-3 gap-2 text-center text-xs font-semibold text-ink-soft">
          {text.demoWallets.map((label) => (
            <span key={label} className="rounded-xl border border-line py-3">
              {label}
            </span>
          ))}
        </div>
      ) : null}
      {error && <PaymentError message={error} />}
      <PayButton
        busy={busy === "success"}
        disabled={busy !== null}
        onClick={() => run("success")}
        label={f(method === "stripe" ? text.payDemo : text.payPaypalDemo, { amount })}
      />
      <PayButton
        variant="ghost"
        busy={busy === "decline"}
        disabled={busy !== null}
        onClick={() => run("decline")}
        label={text.simulateDecline}
      />
    </div>
  );
}
