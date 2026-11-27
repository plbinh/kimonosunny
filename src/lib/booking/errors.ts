export type BookingErrorCode =
  | "invalid_request"
  | "unknown_item"
  | "invalid_quantity"
  | "no_guests"
  | "too_many_guests"
  | "out_of_season"
  | "slot_unavailable"
  | "slot_full"
  | "not_found"
  | "hold_expired"
  | "amount_mismatch"
  | "already_paid"
  | "slot_taken"
  | "payment_failed"
  | "payment_not_configured"
  | "payment_declined";

const statusByCode: Record<BookingErrorCode, number> = {
  invalid_request: 400,
  unknown_item: 400,
  invalid_quantity: 400,
  no_guests: 400,
  too_many_guests: 400,
  out_of_season: 400,
  slot_unavailable: 409,
  slot_full: 409,
  not_found: 404,
  hold_expired: 409,
  amount_mismatch: 400,
  already_paid: 409,
  slot_taken: 409,
  payment_failed: 402,
  payment_not_configured: 503,
  payment_declined: 402,
};

export class BookingError extends Error {
  readonly code: BookingErrorCode;
  readonly status: number;

  constructor(code: BookingErrorCode, message: string) {
    super(message);
    this.name = "BookingError";
    this.code = code;
    this.status = statusByCode[code];
  }
}
