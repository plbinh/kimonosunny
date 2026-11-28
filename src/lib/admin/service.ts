import { findPlan } from "@/data/pricing";
import { defaultLocale } from "@/i18n/config";
import { cancelAndRefund, policyRefund, recordAudit, type Refunder } from "@/lib/booking/cancellation";
import { bookingConfig } from "@/lib/booking/config";
import { BookingError } from "@/lib/booking/errors";
import { computeQuote } from "@/lib/booking/pricing";
import { capacityFrom, makeReference } from "@/lib/booking/service";
import { createSqlBookingStore, HOLDING, toBooking, type BookingRow, type SqlDatabase } from "@/lib/booking/sql-store";
import { daysBetween, isValidDate, monthDates, monthOf, slotTimes, tokyoToday } from "@/lib/booking/time";
import type { BalanceMethod, Booking, BookingRequest, BookingStatus } from "@/lib/booking/types";

import { buildReport } from "./report";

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

export type { Refunder };

export type PaymentEventRow = {
  provider: "stripe" | "paypal";
  eventId: string;
  type: string;
  bookingId: string | null;
  bookingReference: string | null;
  receivedAt: string;
  outcome: string;
  needsAction: boolean;
  detail: Record<string, unknown>;
  resolvedAt: string | null;
  resolvedBy: string | null;
};
export type AuditEntry = { at: string; actor: string; action: string; detail: Record<string, unknown> };
export type SlotLoad = { time: string; capacity: number; held: number };
export type DaySummary = { date: string; bookings: number; guests: number; capacity: number; closed: boolean };
export type CapacityRule = { date: string; time: string; capacity: number; note: string };
export type RefundChoice = "policy" | "full" | "none";
export type NewBooking = BookingRequest & { deposit: { amount: number; method: BalanceMethod } | null };

const METHODS: BalanceMethod[] = ["cash", "card", "other"];

const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "đang chờ cọc",
  confirmed: "đã xác nhận",
  checked_in: "khách đã đến",
  completed: "đã hoàn tất",
  no_show: "khách không đến",
  cancelled: "đã huỷ",
};

const MAX_RANGE_DAYS = 366;

const isConfigClosed = (date: string) => (bookingConfig.closedDates as readonly string[]).includes(date.slice(5));
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Everything the shop does with bookings. Every change that depends on a booking's current state or a
 * slot's free places is one conditional SQL statement, so two staff members cannot step on each other.
 */
export function createAdminService(db: SqlDatabase, deps: { refund: Refunder }) {
  const store = createSqlBookingStore(db);

  const find = async (id: string) => {
    const row = await db.prepare("SELECT * FROM bookings WHERE id = ?").bind(id).first<BookingRow>();
    return row ? toBooking(row) : null;
  };

  const requireBooking = async (id: string) => {
    const booking = await find(id);
    if (!booking) throw new AdminError("not_found", "Không tìm thấy lịch hẹn này.");
    return booking;
  };

  const requireOwner = (user: AdminUser) => {
    if (user.role !== "owner") throw new AdminError("forbidden", "Chỉ chủ tiệm mới được làm thao tác này.");
  };

  const log = (user: AdminUser, action: string, bookingId: string | null, detail: Record<string, unknown>, now: Date) =>
    recordAudit(db, user.email, action, bookingId, detail, now);

  const capacityOf = async (date: string) => {
    const capacity = capacityFrom(await store.capacity(date, date));
    return (time: string) => (isConfigClosed(date) ? 0 : capacity(date, time));
  };

  const checkSlot = (date: string, time: string, now: Date) => {
    if (!isValidDate(date) || !slotTimes().includes(time)) {
      throw new AdminError("invalid_input", "Ngày hoặc giờ không hợp lệ. Giờ phải là một khung 30 phút từ 09:00 đến 16:00.");
    }
    if (date < tokyoToday(now)) throw new AdminError("invalid_input", "Không thể chọn ngày đã qua.");
  };

  /** Moves a booking from one of `from` states, or explains why it cannot. */
  const transition = async (
    user: AdminUser,
    id: string,
    action: string,
    from: BookingStatus[],
    set: string,
    params: unknown[],
    now: Date,
    detail: Record<string, unknown> = {},
  ) => {
    const { meta } = await db
      .prepare(`UPDATE bookings SET ${set} WHERE id = ? AND status IN (${from.map(() => "?").join(", ")})`)
      .bind(...params, id, ...from)
      .run();
    if (meta.changes !== 1) {
      const current = await requireBooking(id);
      throw new AdminError("invalid_state", `Không thể làm việc này khi lịch hẹn đang ở trạng thái "${STATUS_LABEL[current.status]}".`);
    }
    await log(user, action, id, detail, now);
    return requireBooking(id);
  };

  /** Bookings visiting from `from` to `to` that were paid or made by the shop (no unpaid holds). */
  const between = async (user: AdminUser, from: string, to: string) => {
    requireOwner(user);
    if (!isValidDate(from) || !isValidDate(to) || from > to || daysBetween(from, to) >= MAX_RANGE_DAYS) {
      throw new AdminError("invalid_input", "Khoảng ngày không hợp lệ. Hãy chọn từ ngày đến ngày, tối đa một năm.");
    }
    const { results } = await db
      .prepare("SELECT * FROM bookings WHERE date BETWEEN ? AND ? AND status <> 'pending' ORDER BY date, time, created_at")
      .bind(from, to)
      .all<BookingRow>();
    return results.map(toBooking);
  };

  return {
    /** The day's bookings in time order (expired holds left out) and each slot's load. */
    async day(date: string, now: Date) {
      const at = now.toISOString();
      const [{ results }, held, capacity] = await Promise.all([
        db
          .prepare(
            `SELECT * FROM bookings WHERE date = ? AND NOT (status = 'pending' AND hold_expires_at <= ?)
             ORDER BY time, created_at`,
          )
          .bind(date, at)
          .all<BookingRow>(),
        store.heldGuests(date, date, now),
        capacityOf(date),
      ]);
      const slots: SlotLoad[] = slotTimes().map((time) => ({
        time,
        capacity: capacity(time),
        held: held.get(`${date} ${time}`) ?? 0,
      }));
      return { bookings: results.map(toBooking), slots };
    },

    /** Bookings whose reference, name, email or phone contains `query`, newest visit first. */
    async search(query: string) {
      const text = query.trim();
      if (text.length < 2) return [];
      const like = `%${escapeLike(text)}%`;
      const { results } = await db
        .prepare(
          `SELECT * FROM bookings
           WHERE reference LIKE ?1 ESCAPE '\\' OR contact_name LIKE ?1 ESCAPE '\\'
              OR contact_email LIKE ?1 ESCAPE '\\' OR contact_phone LIKE ?1 ESCAPE '\\'
           ORDER BY date DESC, time DESC LIMIT 50`,
        )
        .bind(like)
        .all<BookingRow>();
      return results.map(toBooking);
    },

    /** Bookings, guests and capacity for each day of a month. */
    async month(month: string, now: Date): Promise<DaySummary[]> {
      const dates = monthDates(month);
      const from = dates[0];
      const to = dates[dates.length - 1];
      const [{ results }, rules] = await Promise.all([
        db
          .prepare(
            `SELECT date, COUNT(*) AS bookings, SUM(guests) AS guests FROM bookings
             WHERE date BETWEEN ? AND ? AND ${HOLDING()} GROUP BY date`,
          )
          .bind(from, to, now.toISOString())
          .all<{ date: string; bookings: number; guests: number }>(),
        store.capacity(from, to),
      ]);
      const capacity = capacityFrom(rules);
      const byDate = new Map(results.map((r) => [r.date, r]));
      return dates.map((date) => {
        const total = isConfigClosed(date) ? 0 : slotTimes().reduce((sum, time) => sum + capacity(date, time), 0);
        const row = byDate.get(date);
        return {
          date,
          bookings: Number(row?.bookings ?? 0),
          guests: Number(row?.guests ?? 0),
          capacity: total,
          closed: total === 0,
        };
      });
    },

    async booking(id: string) {
      const booking = await requireBooking(id);
      const { results } = await db
        .prepare("SELECT at, actor, action, detail FROM audit_log WHERE booking_id = ? ORDER BY id")
        .bind(id)
        .all<{ at: string; actor: string; action: string; detail: string }>();
      const log: AuditEntry[] = results.map((r) => ({ ...r, detail: JSON.parse(r.detail) as Record<string, unknown> }));
      return { booking, log };
    },

    checkIn(user: AdminUser, id: string, now: Date) {
      return transition(user, id, "check_in", ["confirmed"], "status = 'checked_in', checked_in_at = ?", [now.toISOString()], now);
    },

    complete(user: AdminUser, id: string, balance: { amount: number; method: BalanceMethod }, now: Date) {
      if (!Number.isInteger(balance.amount) || balance.amount < 0 || !METHODS.includes(balance.method)) {
        throw new AdminError("invalid_input", "Số tiền hoặc cách thanh toán không hợp lệ.");
      }
      const at = now.toISOString();
      return transition(
        user,
        id,
        "complete",
        ["confirmed", "checked_in"],
        "status = 'completed', completed_at = ?, checked_in_at = COALESCE(checked_in_at, ?), balance_amount = ?, balance_method = ?",
        [at, at, balance.amount, balance.method],
        now,
        balance,
      );
    },

    markNoShow(user: AdminUser, id: string, now: Date) {
      return transition(user, id, "no_show", ["confirmed"], "status = 'no_show', no_show_at = ?", [now.toISOString()], now);
    },

    /** Undoes an arrival, completion or no-show entered by mistake. */
    reopen(user: AdminUser, id: string, now: Date) {
      return transition(
        user,
        id,
        "reopen",
        ["checked_in", "completed", "no_show"],
        `status = 'confirmed', checked_in_at = NULL, completed_at = NULL, no_show_at = NULL,
         balance_amount = NULL, balance_method = NULL`,
        [],
        now,
      );
    },

    updateNotes(user: AdminUser, id: string, notes: string, now: Date) {
      const text = notes.trim().slice(0, 2000);
      return transition(
        user,
        id,
        "notes",
        ["pending", "confirmed", "checked_in", "completed", "no_show", "cancelled"],
        "internal_notes = ?",
        [text],
        now,
      );
    },

    async reschedule(user: AdminUser, id: string, to: { date: string; time: string }, now: Date) {
      checkSlot(to.date, to.time, now);
      const limit = (await capacityOf(to.date))(to.time);
      const before = await requireBooking(id);
      const { meta } = await db
        .prepare(
          `UPDATE bookings SET date = ?, time = ?, reminder_sent_at = NULL
           WHERE id = ? AND status IN ('pending', 'confirmed')
             AND guests + (SELECT COALESCE(SUM(o.guests), 0) FROM bookings o
               WHERE o.date = ? AND o.time = ? AND o.id <> bookings.id AND ${HOLDING("o.")}) <= ?`,
        )
        .bind(to.date, to.time, id, to.date, to.time, now.toISOString(), limit)
        .run();
      if (meta.changes !== 1) {
        const current = await requireBooking(id);
        if (current.status !== "pending" && current.status !== "confirmed") {
          throw new AdminError("invalid_state", `Không thể đổi giờ khi lịch hẹn đang ở trạng thái "${STATUS_LABEL[current.status]}".`);
        }
        throw new AdminError("slot_full", "Khung giờ này không còn đủ chỗ cho nhóm khách.");
      }
      await log(user, "reschedule", id, { from: `${before.date} ${before.time}`, to: `${to.date} ${to.time}` }, now);
      return requireBooking(id);
    },

    /**
     * Cancels a booking and frees its places. Refund "policy" returns the whole deposit up to 3 days
     * before the visit and nothing after. The booking is cancelled first; if the refund then fails,
     * the error says so and the refund must be done by hand.
     */
    async cancel(user: AdminUser, id: string, choice: { reason: string; refund: RefundChoice }, now: Date) {
      requireOwner(user);
      const booking = await requireBooking(id);
      if (booking.status === "cancelled" || booking.status === "completed") {
        throw new AdminError("invalid_state", `Không thể huỷ khi lịch hẹn đang ở trạng thái "${STATUS_LABEL[booking.status]}".`);
      }
      const amount =
        choice.refund === "none" ? 0 : choice.refund === "full" ? (booking.payment?.amount ?? 0) : policyRefund(booking, now);
      const reason = choice.reason.trim().slice(0, 500);

      const result = await cancelAndRefund(db, booking, { actor: user.email, reason, amount, refund: deps.refund }, now);
      if (result === "conflict") throw new AdminError("invalid_state", "Lịch hẹn vừa được người khác thay đổi. Hãy tải lại trang.");
      if (result === "refund_failed") {
        throw new AdminError(
          "refund_failed",
          "Đã huỷ lịch hẹn nhưng chưa hoàn được tiền cọc. Hãy hoàn tiền thủ công trong Stripe hoặc PayPal.",
        );
      }
      return requireBooking(id);
    },

    /** A booking taken by phone, email or at the counter: confirmed at once, deposit optional. */
    async createBooking(user: AdminUser, input: NewBooking, now: Date) {
      checkSlot(input.date, input.time, now);
      let quote;
      try {
        quote = computeQuote(input);
      } catch (error) {
        if (error instanceof BookingError && error.code === "too_many_guests") {
          throw new AdminError("invalid_input", `Mỗi lịch hẹn tối đa ${bookingConfig.maxGuests} khách. Hãy tách thành nhiều lịch hẹn.`);
        }
        if (error instanceof BookingError) throw new AdminError("invalid_input", "Hãy chọn ít nhất một gói với số lượng hợp lệ.");
        throw error;
      }
      for (const line of quote.lines) {
        const months = line.kind === "plan" ? findPlan(line.id)?.seasonalMonths : undefined;
        if (months && !months.includes(monthOf(input.date))) {
          throw new AdminError("invalid_input", "Gói Yukata chỉ cho thuê từ tháng 6 đến tháng 9.");
        }
      }
      const name = input.contact.name.trim();
      if (name.length < 2) throw new AdminError("invalid_input", "Hãy nhập tên khách.");
      if (input.deposit && (!Number.isInteger(input.deposit.amount) || input.deposit.amount <= 0 || !METHODS.includes(input.deposit.method))) {
        throw new AdminError("invalid_input", "Tiền cọc hoặc cách thu không hợp lệ.");
      }

      const limit = (await capacityOf(input.date))(input.time);
      for (let attempt = 0; attempt < 5; attempt++) {
        const reference = makeReference();
        const booking: Booking = {
          id: crypto.randomUUID(),
          reference,
          status: "confirmed",
          createdAt: now.toISOString(),
          holdExpiresAt: now.toISOString(),
          date: input.date,
          time: input.time,
          guests: quote.guests,
          quote,
          contact: {
            name,
            email: input.contact.email.trim(),
            phone: input.contact.phone.trim(),
            notes: input.contact.notes.trim(),
          },
          locale: input.locale ?? defaultLocale,
          source: "admin",
          ...(input.deposit
            ? {
                payment: {
                  provider: "manual" as const,
                  reference: `manual-${reference}`,
                  amount: input.deposit.amount,
                  currency: "JPY",
                  paidAt: now.toISOString(),
                },
              }
            : {}),
        };
        const result = await store.insertIfFits(booking, limit, now);
        if (result === "full") throw new AdminError("slot_full", "Khung giờ này không còn đủ chỗ cho nhóm khách.");
        if (result === "inserted") {
          await log(user, "create", booking.id, { deposit: input.deposit }, now);
          return requireBooking(booking.id);
        }
      }
      throw new Error("Could not find a free booking reference.");
    },

    /** Money, no-shows and who the guests are, for visits in a date range. Owner only. */
    async report(user: AdminUser, from: string, to: string, now: Date) {
      return buildReport(await between(user, from, to), { from, to }, now);
    },

    /** The bookings behind a report, for the CSV export. Owner only. */
    bookingsBetween(user: AdminUser, from: string, to: string) {
      return between(user, from, to);
    },

    /** How many webhook events still need someone at the shop. */
    async openPaymentAlerts() {
      const row = await db
        .prepare("SELECT COUNT(*) AS open FROM payment_events WHERE needs_action = 1 AND resolved_at IS NULL")
        .bind()
        .first<{ open: number }>();
      return Number(row?.open ?? 0);
    },

    /** The latest webhook events that mattered to a booking, those still needing action first. Owner only. */
    async paymentEvents(user: AdminUser, limit = 100): Promise<PaymentEventRow[]> {
      requireOwner(user);
      const { results } = await db
        .prepare(
          `SELECT e.*, b.reference AS booking_reference FROM payment_events e LEFT JOIN bookings b ON b.id = e.booking_id
           WHERE e.outcome <> 'ignored'
           ORDER BY (e.needs_action = 1 AND e.resolved_at IS NULL) DESC, e.received_at DESC LIMIT ?`,
        )
        .bind(limit)
        .all<{
          provider: "stripe" | "paypal";
          event_id: string;
          type: string;
          booking_id: string | null;
          booking_reference: string | null;
          received_at: string;
          outcome: string;
          needs_action: number;
          detail: string;
          resolved_at: string | null;
          resolved_by: string | null;
        }>();
      return results.map((r) => ({
        provider: r.provider,
        eventId: r.event_id,
        type: r.type,
        bookingId: r.booking_id,
        bookingReference: r.booking_reference,
        receivedAt: r.received_at,
        outcome: r.outcome,
        needsAction: Number(r.needs_action) === 1,
        detail: JSON.parse(r.detail) as Record<string, unknown>,
        resolvedAt: r.resolved_at,
        resolvedBy: r.resolved_by,
      }));
    },

    /** Marks a flagged payment as dealt with (refunded, rebooked, dispute answered). Owner only. */
    async resolvePaymentEvent(user: AdminUser, provider: string, eventId: string, now: Date) {
      requireOwner(user);
      const event = await db
        .prepare("SELECT booking_id FROM payment_events WHERE provider = ? AND event_id = ?")
        .bind(provider, eventId)
        .first<{ booking_id: string | null }>();
      const { meta } = await db
        .prepare(
          `UPDATE payment_events SET resolved_at = ?, resolved_by = ?
           WHERE provider = ? AND event_id = ? AND needs_action = 1 AND resolved_at IS NULL`,
        )
        .bind(now.toISOString(), user.email, provider, eventId)
        .run();
      if (meta.changes !== 1) throw new AdminError("invalid_state", "Sự kiện này không cần xử lý hoặc đã được đánh dấu xong.");
      await log(user, "payment_resolved", event?.booking_id ?? null, { provider, eventId }, now);
    },

    /** Upcoming capacity rules and the default capacity. */
    async capacitySettings(fromDate: string) {
      const [setting, { results }] = await Promise.all([
        db.prepare("SELECT value FROM settings WHERE key = 'default_capacity'").bind().first<{ value: string }>(),
        db
          .prepare("SELECT date, time, capacity, note FROM slot_capacity WHERE date >= ? ORDER BY date, time")
          .bind(fromDate)
          .all<CapacityRule>(),
      ]);
      return {
        defaultCapacity: setting ? Number(setting.value) : bookingConfig.slotCapacity,
        rules: results.map((r) => ({ ...r, capacity: Number(r.capacity) })),
      };
    },

    /** Sets (or with capacity null, removes) the capacity of a whole day ("*") or one slot. 0 closes it. */
    async setCapacity(
      user: AdminUser,
      rule: { date: string; time: string; capacity: number | null; note: string },
      now: Date,
    ) {
      requireOwner(user);
      if (!isValidDate(rule.date) || (rule.time !== "*" && !slotTimes().includes(rule.time))) {
        throw new AdminError("invalid_input", "Ngày hoặc khung giờ không hợp lệ.");
      }
      if (rule.capacity === null) {
        await db.prepare("DELETE FROM slot_capacity WHERE date = ? AND time = ?").bind(rule.date, rule.time).run();
      } else {
        if (!Number.isInteger(rule.capacity) || rule.capacity < 0 || rule.capacity > 99) {
          throw new AdminError("invalid_input", "Sức chứa phải là số nguyên từ 0 đến 99.");
        }
        await db
          .prepare(
            `INSERT INTO slot_capacity (date, time, capacity, note, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT (date, time) DO UPDATE SET capacity = excluded.capacity, note = excluded.note,
               updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
          )
          .bind(rule.date, rule.time, rule.capacity, rule.note.trim().slice(0, 200), now.toISOString(), user.email)
          .run();
      }
      await log(user, "capacity", null, rule, now);
    },

    async setDefaultCapacity(user: AdminUser, capacity: number, now: Date) {
      requireOwner(user);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 99) {
        throw new AdminError("invalid_input", "Sức chứa mặc định phải là số nguyên từ 1 đến 99.");
      }
      await db
        .prepare(
          `INSERT INTO settings (key, value) VALUES ('default_capacity', ?)
           ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
        )
        .bind(String(capacity))
        .run();
      await log(user, "default_capacity", null, { capacity }, now);
    },
  };
}

export type AdminService = ReturnType<typeof createAdminService>;
