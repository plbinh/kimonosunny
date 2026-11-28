import type { GuestRefund, ManageView } from "@/lib/booking/manage";
import type { BookingRequest, DayAvailability, DayStatus, PublicBooking } from "@/lib/booking/types";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("network", "We could not reach the server. Check your connection and try again.", 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      data?.error?.code ?? "server_error",
      data?.error?.message ?? "Something went wrong. Please try again.",
      response.status,
    );
  }
  return data as T;
}

export const bookingApi = {
  month: (month: string, guests: number) =>
    request<{ month: string; days: { date: string; status: DayStatus }[] }>(
      `/api/availability?month=${month}&guests=${guests}`,
    ),
  day: (date: string, guests: number) => request<DayAvailability>(`/api/availability?date=${date}&guests=${guests}`),
  create: (body: BookingRequest) => request<PublicBooking>("/api/bookings", body),
  get: (id: string) => request<PublicBooking>(`/api/bookings/${encodeURIComponent(id)}`),
  demoPay: (bookingId: string, method: "stripe" | "paypal", outcome: "success" | "decline") =>
    request<PublicBooking>("/api/payments/demo", { bookingId, method, outcome }),
  stripeIntent: (bookingId: string) =>
    request<{ clientSecret: string; holdExpiresAt: string }>("/api/payments/stripe/intent", { bookingId }),
  stripeConfirm: (bookingId: string, paymentIntentId: string) =>
    request<PublicBooking>("/api/payments/stripe/confirm", { bookingId, paymentIntentId }),
  paypalOrder: (bookingId: string) =>
    request<{ orderId: string; holdExpiresAt: string }>("/api/payments/paypal/order", { bookingId }),
  paypalCapture: (bookingId: string, orderId: string) =>
    request<PublicBooking>("/api/payments/paypal/capture", { bookingId, orderId }),
  manage: (token: string) => request<ManageView>("/api/manage", { token }),
  manageCancel: (token: string) => request<{ view: ManageView; refund: GuestRefund }>("/api/manage/cancel", { token }),
  manageReschedule: (token: string, date: string, time: string) =>
    request<{ view: ManageView }>("/api/manage/reschedule", { token, date, time }),
};
