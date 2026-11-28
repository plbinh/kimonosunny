import { Suspense } from "react";

import { BookingHeader } from "@/components/booking/BookingHeader";
import { Confirmation } from "@/components/booking/Confirmation";
import { PanelLoading } from "@/components/booking/PaymentParts";
import { getDictionary } from "@/i18n/dictionaries/load";
import { pageMetadata, resolveLocale } from "@/i18n/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/book/confirmation">) {
  const metadata = await pageMetadata(params, "/book/confirmation", (meta) => ({ title: meta.confirmationTitle }));
  return { ...metadata, robots: { index: false } };
}

export default async function ConfirmationPage({ params }: PageProps<"/[lang]/book/confirmation">) {
  const { booking } = await getDictionary(await resolveLocale(params));
  return (
    <>
      <BookingHeader />
      <main className="min-h-[100svh] px-5 pt-32 pb-24 md:px-10">
        <Suspense fallback={<PanelLoading label={booking.confirmation.loading} />}>
          <Confirmation />
        </Suspense>
      </main>
    </>
  );
}
