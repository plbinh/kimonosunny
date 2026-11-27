import type { Metadata } from "next";
import { Suspense } from "react";

import { BookingHeader } from "@/components/booking/BookingHeader";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { PanelLoading } from "@/components/booking/PaymentParts";
import { getPaymentClientConfig } from "@/lib/payments/config";

export const metadata: Metadata = {
  title: "Book your visit — Sunny Kimono Rental",
  description: "Choose your kimono plan, pick a time and pay a deposit to confirm your visit.",
};

export default function BookPage() {
  const payments = getPaymentClientConfig();
  return (
    <>
      <BookingHeader />
      <main className="min-h-[100svh]">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1280px] px-5 pt-32 md:px-10">
              <PanelLoading label="Loading booking…" />
            </div>
          }
        >
          <BookingWizard payments={payments} />
        </Suspense>
      </main>
    </>
  );
}
