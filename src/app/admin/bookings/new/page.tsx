import { NewBookingForm } from "@/components/admin/NewBookingForm";
import { NoAccess } from "@/components/admin/ui";
import { currentAdmin } from "@/lib/admin/session";
import { isValidDate, tokyoToday } from "@/lib/booking/time";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewBookingPage({ searchParams }: Props) {
  if (!(await currentAdmin())) return <NoAccess />;
  const params = await searchParams;
  const today = tokyoToday(new Date());
  const date = typeof params.date === "string" && isValidDate(params.date) && params.date >= today ? params.date : today;
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Tạo lịch hẹn</h1>
      <NewBookingForm today={today} defaultDate={date} />
    </div>
  );
}
