import { Suspense } from "react";

import { BookingHeader } from "@/components/booking/BookingHeader";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { PanelLoading } from "@/components/booking/PaymentParts";
import { getDictionary } from "@/i18n/dictionaries/load";
import { pageMetadata, resolveLocale } from "@/i18n/metadata";
import { getPaymentClientConfig } from "@/lib/payments/config";

export function generateMetadata({ params }: PageProps<"/[lang]/book">) {
  return pageMetadata(params, "/book", (meta) => ({ title: meta.bookTitle, description: meta.bookDescription }));
}

export default async function BookPage({ params }: PageProps<"/[lang]/book">) {
  const { booking } = await getDictionary(await resolveLocale(params));
  const payments = getPaymentClientConfig();
  return (
    <>
      <BookingHeader />
      <main className="min-h-[100svh]">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1280px] px-5 pt-32 md:px-10">
              <PanelLoading label={booking.loading} />
            </div>
          }
        >
          <BookingWizard payments={payments} />
        </Suspense>
      </main>
    </>
  );
}
