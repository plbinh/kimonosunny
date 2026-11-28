import { bookingsCsv } from "@/lib/admin/csv";
import { AdminError } from "@/lib/admin/service";
import { adminService, currentAdmin } from "@/lib/admin/session";

/** The bookings of a date range as a CSV file. Owner only: it holds guests' contact details and money. */
export async function GET(request: Request) {
  const user = await currentAdmin();
  if (!user) return new Response("Bạn chưa đăng nhập hoặc không có quyền.", { status: 403 });
  const params = new URL(request.url).searchParams;
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  try {
    const bookings = await adminService().bookingsBetween(user, from, to);
    return new Response(bookingsCsv(bookings), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="sunny-bookings-${from}_${to}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof AdminError) {
      return new Response(error.message, { status: error.code === "forbidden" ? 403 : 400, headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    throw error;
  }
}
