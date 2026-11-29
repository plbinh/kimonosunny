import type { Locale } from "@/i18n/config";
import type { BalanceMethod, BookingStatus, PaymentProvider } from "@/lib/booking/types";

import type { KimonoStatus } from "./kimono";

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

/** What a Stripe or PayPal webhook event did. */
export const paymentOutcomeLabel: Record<string, string> = {
  confirmed: "Xác nhận lịch hẹn mà trình duyệt của khách chưa báo về",
  already_confirmed: "Lịch hẹn đã được xác nhận trước đó",
  unknown_booking: "Không thuộc lịch hẹn nào của web",
  slot_taken: "Khách đã trả cọc nhưng khung giờ đã hết chỗ",
  paid_twice: "Khách trả cọc 2 lần cho một lịch hẹn",
  paid_after_cancel: "Khách trả cọc cho lịch hẹn đã huỷ",
  amount_mismatch: "Số tiền cọc không khớp",
  refund_recorded: "Cổng thanh toán báo đã hoàn tiền",
  disputed: "Khách khiếu nại thanh toán (chargeback)",
  ignored: "Không cần làm gì",
};

/** Who did something to a booking, as shown in its log. Admins appear by email. */
export const actorLabel = (actor: string) =>
  ({ guest: "khách (qua link email)", stripe: "Stripe", paypal: "PayPal" })[actor] ?? actor;

export const kimonoStatusLabel: Record<KimonoStatus, string> = {
  available: "Sẵn sàng",
  rented: "Đang cho thuê",
  cleaning: "Đang giặt",
  repair: "Cần sửa",
  retired: "Ngừng dùng",
};

/** "M", "Free size", "120 cm". */
export const sizeLabel = (size: string) => (!size ? "—" : size === "F" ? "Free size" : /^\d+$/.test(size) ? `${size} cm` : size);
