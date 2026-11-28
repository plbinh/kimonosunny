"use client";

import { PayPalOneTimePaymentButton, PayPalProvider } from "@paypal/react-paypal-js/sdk-v6";
import { useState } from "react";

import { localeSettings } from "@/i18n/config";
import { useCatalog } from "@/i18n/catalog";
import { useI18n } from "@/i18n/I18nProvider";
import type { PublicBooking } from "@/lib/booking/types";

import { bookingApi } from "./api";
import { PaymentError } from "./PaymentParts";

type Props = {
  clientId: string;
  environment: "sandbox" | "production";
  booking: PublicBooking;
  onPaid: (booking: PublicBooking) => void;
};

export default function PayPalCheckout({ clientId, environment, booking, onPaid }: Props) {
  const [error, setError] = useState<string | null>(null);
  const { locale, t } = useI18n();
  const catalog = useCatalog();

  return (
    <PayPalProvider
      clientId={clientId}
      environment={environment}
      components={["paypal-payments"]}
      pageType="checkout"
      locale={localeSettings[locale].paypal}
    >
      <div className="space-y-4">
        <PayPalOneTimePaymentButton
          type="pay"
          createOrder={async () => {
            setError(null);
            const { orderId } = await bookingApi.paypalOrder(booking.id);
            return { orderId };
          }}
          onApprove={async ({ orderId }) => {
            try {
              onPaid(await bookingApi.paypalCapture(booking.id, orderId));
            } catch (e) {
              setError(catalog.error(e));
            }
          }}
          onCancel={() => setError(t.booking.payment.paypalCancelled)}
          onError={() => setError(t.booking.payment.paypalFailed)}
        />
        {error && <PaymentError message={error} />}
      </div>
    </PayPalProvider>
  );
}
