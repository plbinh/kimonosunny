import { Suspense } from "react";

import { BookingHeader } from "@/components/booking/BookingHeader";
import { ManageBooking } from "@/components/booking/ManageBooking";
import { PanelLoading } from "@/components/booking/PaymentParts";
import { getDictionary } from "@/i18n/dictionaries/load";
import { pageMetadata, resolveLocale } from "@/i18n/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/book/manage">) {
  const metadata = await pageMetadata(params, "/book/manage", (meta) => ({ title: meta.manageTitle }));
  // The address holds the guest's secret link: keep it out of search engines and of other sites' logs.
  return { ...metadata, robots: { index: false, follow: false }, referrer: "no-referrer" as const };
}

/** Opened from the link in a guest's emails: change the time or cancel, by the 3-day policy. */
export default async function ManagePage({ params }: PageProps<"/[lang]/book/manage">) {
  const { booking } = await getDictionary(await resolveLocale(params));
  return (
    <>
      <BookingHeader />
      <main className="min-h-[100svh] px-5 pt-32 pb-24 md:px-10">
        <Suspense fallback={<PanelLoading label={booking.manage.loading} />}>
          <ManageBooking />
        </Suspense>
      </main>
    </>
  );
}
