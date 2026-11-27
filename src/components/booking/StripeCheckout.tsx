"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Appearance, type Stripe } from "@stripe/stripe-js";
import { useEffect, useState, type FormEvent } from "react";

import { formatYen } from "@/data/pricing";
import type { PublicBooking } from "@/lib/booking/types";

import { bookingApi } from "./api";
import { PayButton, PaymentError, PanelLoading } from "./PaymentParts";

const stripePromises = new Map<string, Promise<Stripe | null>>();

function getStripe(key: string) {
  if (!stripePromises.has(key)) stripePromises.set(key, loadStripe(key));
  return stripePromises.get(key)!;
}

const appearance: Appearance = {
  theme: "flat",
  variables: {
    colorPrimary: "#1c1915",
    colorBackground: "#ffffff",
    colorText: "#1c1915",
    colorDanger: "#b8432b",
    fontFamily: "Manrope, system-ui, sans-serif",
    borderRadius: "12px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { border: "1px solid #d9cdbb", padding: "14px" },
    ".Input:focus": { border: "1px solid #1c1915", boxShadow: "none" },
    ".Tab": { border: "1px solid #d9cdbb" },
    ".Tab--selected": { border: "1px solid #1c1915" },
  },
};

type Props = {
  publishableKey: string;
  booking: PublicBooking;
  onPaid: (booking: PublicBooking) => void;
};

export default function StripeCheckout({ publishableKey, booking, onPaid }: Props) {
  const [intent, setIntent] = useState<{ id: string; secret?: string; error?: string } | null>(null);

  useEffect(() => {
    let active = true;
    bookingApi
      .stripeIntent(booking.id)
      .then((r) => active && setIntent({ id: booking.id, secret: r.clientSecret }))
      .catch((e: Error) => active && setIntent({ id: booking.id, error: e.message }));
    return () => {
      active = false;
    };
  }, [booking.id]);

  if (!intent || intent.id !== booking.id) return <PanelLoading label="Preparing secure card payment…" />;
  if (intent.error || !intent.secret) return <PaymentError message={intent.error ?? "Could not start the payment."} />;

  return (
    <Elements stripe={getStripe(publishableKey)} options={{ clientSecret: intent.secret, appearance, locale: "en" }}>
      <StripeForm booking={booking} onPaid={onPaid} />
    </Elements>
  );
}

function StripeForm({ booking, onPaid }: Omit<Props, "publishableKey">) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async (event: FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const result = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: { return_url: `${window.location.origin}/book/confirmation?id=${booking.id}` },
    });
    if (result.error) {
      setError(result.error.message ?? "The payment did not go through.");
      setBusy(false);
      return;
    }
    if (result.paymentIntent.status !== "succeeded") {
      setError("Your payment is still processing. We will email you when it completes.");
      setBusy(false);
      return;
    }
    try {
      onPaid(await bookingApi.stripeConfirm(booking.id, result.paymentIntent.id));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={pay} className="space-y-6">
      <PaymentElement options={{ layout: "tabs" }} />
      {error && <PaymentError message={error} />}
      <PayButton busy={busy} disabled={!stripe || !elements} label={`Pay ${formatYen(booking.quote.deposit)} deposit`} />
    </form>
  );
}
