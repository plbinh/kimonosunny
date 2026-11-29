export type AdminRole = "owner" | "staff";
export type AdminUser = { email: string; role: AdminRole };

export type AdminErrorCode = "forbidden" | "not_found" | "invalid_state" | "invalid_input" | "slot_full" | "refund_failed";

/** Errors for the admin screens. Messages are in Vietnamese, the admin's language. */
export class AdminError extends Error {
  readonly code: AdminErrorCode;

  constructor(code: AdminErrorCode, message: string) {
    super(message);
    this.name = "AdminError";
    this.code = code;
  }
}

export function requireOwner(user: AdminUser) {
  if (user.role !== "owner") throw new AdminError("forbidden", "Chỉ chủ tiệm mới được làm thao tác này.");
}
