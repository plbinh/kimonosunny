import type { Locale } from "@/i18n/config";
import type { BalanceMethod, BookingStatus, PaymentProvider } from "@/lib/booking/types";

/** Vietnamese words for the admin screens and the shop's emails. */
export const statusLabel: Record<BookingStatus, string> = {
  pending: "Đang chờ cọc",
  confirmed: "Đã xác nhận",
  checked_in: "Khách đã đến",
  completed: "Hoàn tất",
  no_show: "Không đến",
  cancelled: "Đã huỷ",
};

export const languageLabel: Record<Locale, string> = {
  en: "Tiếng Anh",
  ja: "Tiếng Nhật",
  ko: "Tiếng Hàn",
  "zh-hans": "Tiếng Trung giản thể",
  "zh-hant": "Tiếng Trung phồn thể",
};

export const methodLabel: Record<BalanceMethod, string> = { cash: "Tiền mặt", card: "Thẻ", other: "Khác" };

export const providerLabel: Record<PaymentProvider, string> = {
  stripe: "Thẻ (Stripe)",
  paypal: "PayPal",
  demo: "Demo",
  manual: "Thu tại tiệm",
};
