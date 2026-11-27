import type { Metadata } from "next";
import { Suspense } from "react";

import { BookingHeader } from "@/components/booking/BookingHeader";
import { Confirmation } from "@/components/booking/Confirmation";
import { PanelLoading } from "@/components/booking/PaymentParts";

export const metadata: Metadata = {
  title: "Booking confirmed — Sunny Kimono Rental",
  robots: { index: false },
};

export default function ConfirmationPage() {
  return (
    <>
      <BookingHeader />
      <main className="min-h-[100svh] px-5 pt-32 pb-24 md:px-10">
        <Suspense fallback={<PanelLoading label="Loading your booking…" />}>
          <Confirmation />
        </Suspense>
      </main>
    </>
  );
}
