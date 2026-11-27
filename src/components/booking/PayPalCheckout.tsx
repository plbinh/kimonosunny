"use client";

import { PayPalOneTimePaymentButton, PayPalProvider } from "@paypal/react-paypal-js/sdk-v6";
import { useState } from "react";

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

  return (
    <PayPalProvider clientId={clientId} environment={environment} components={["paypal-payments"]} pageType="checkout" locale="en_US">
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
              setError((e as Error).message);
            }
          }}
          onCancel={() => setError("PayPal was closed before the payment finished. You can try again.")}
          onError={() => setError("PayPal could not complete the payment. Please try again or use a card.")}
        />
        {error && <PaymentError message={error} />}
      </div>
    </PayPalProvider>
  );
}
