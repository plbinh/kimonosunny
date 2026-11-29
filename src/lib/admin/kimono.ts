import { findPlan, pricedPlans } from "@/data/pricing";
import { HOLDING, type SqlDatabase } from "@/lib/booking/sql-store";
import { monthDates } from "@/lib/booking/time";
import type { BookingStatus, Quote } from "@/lib/booking/types";

import { AdminError, requireOwner, type AdminUser } from "./errors";

/** available: on the rail; rented: on a guest today; cleaning: back, being washed; repair: needs fixing; retired: no longer used. */
export type KimonoStatus = "available" | "rented" | "cleaning" | "repair" | "retired";

/** Statuses staff set by hand. "rented" only comes from lending a kimono to a guest. */
export type ManualStatus = Exclude<KimonoStatus, "rented">;

/** Women's sizes by height, F for free size, and children's sizes in cm. */
export const KIMONO_SIZES = ["S", "M", "L", "LL", "F", "100", "110", "120", "130", "140", "150"] as const;

export type KimonoInput = { code: string; planId: string; size: string; color: string; notes: string };

export type KimonoRental = { bookingId: string; bookingReference: string; guestName: string; outAt: string };

export type Kimono = {
  id: string;
  code: string;
  planId: string;
  size: string;
  color: string;
  notes: string;
  status: KimonoStatus;
  photoKey: string | null;
  createdAt: string;
  updatedAt: string;
  /** The guest wearing it now, if it is lent out. */
  rental: KimonoRental | null;
};

export type KimonoFilter = { planId?: string; status?: KimonoStatus; size?: string; query?: string };

export type KimonoLogEntry = { at: string; actor: string; action: string; detail: Record<string, unknown> };

export type RentalRecord = {
  bookingId: string;
  bookingReference: string | null;
  guestName: string | null;
  date: string | null;
  outAt: string;
  outBy: string;
  returnedAt: string | null;
  returnedBy: string | null;
};

export type StockRow = { planId: string; total: number; available: number; rented: number; cleaning: number; repair: number };

/**
 * One plan on one day: kimonos booked, kimonos the shop can use that day (not in repair or retired),
 * and those on the rail right now. `short` only when the plan has kimonos registered at all.
 */
export type PlanDemand = { planId: string; booked: number; usable: number; ready: number; registered: boolean; short: boolean };

/** The part of a Cloudflare R2 bucket used for kimono photos. An R2Bucket binding satisfies it. */
export type PhotoBucket = {
  put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>;
  delete(key: string): Promise<unknown>;
};

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_KEY = /^kimonos\/[\w-]+\/[\w-]+\.(jpg|png|webp)$/;

const STATUS_LABEL: Record<KimonoStatus, string> = {
  available: "sẵn sàng",
  rented: "đang cho thuê",
  cleaning: "đang giặt",
  repair: "cần sửa",
  retired: "ngừng dùng",
};

const PLAN_ORDER = new Map(pricedPlans.map((p, i) => [p.id, i]));

type Row = {
  id: string;
  code: string;
  plan_id: string;
  size: string;
  color: string;
  notes: string;
  status: KimonoStatus;
  photo_key: string | null;
  created_at: string;
  updated_at: string;
  booking_id: string | null;
  booking_reference: string | null;
  guest_name: string | null;
  out_at: string | null;
};

/** Kimonos with the guest wearing each one now, if any. */
const SELECT = `SELECT k.*, r.booking_id, b.reference AS booking_reference, b.contact_name AS guest_name, r.out_at
  FROM kimonos k
  LEFT JOIN kimono_rentals r ON r.kimono_id = k.id AND r.returned_at IS NULL
  LEFT JOIN bookings b ON b.id = r.booking_id`;

const toKimono = (row: Row): Kimono => ({
  id: row.id,
  code: row.code,
  planId: row.plan_id,
  size: row.size,
  color: row.color,
  notes: row.notes,
  status: row.status,
  photoKey: row.photo_key,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  rental:
    row.booking_id && row.out_at
      ? { bookingId: row.booking_id, bookingReference: row.booking_reference ?? "", guestName: row.guest_name ?? "", outAt: row.out_at }
      : null,
});

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

function log(db: SqlDatabase, actor: string, kimonoId: string, action: string, detail: Record<string, unknown>, now: Date) {
  return db
    .prepare("INSERT INTO kimono_log (kimono_id, at, actor, action, detail) VALUES (?, ?, ?, ?, ?)")
    .bind(kimonoId, now.toISOString(), actor, action, JSON.stringify(detail))
    .run();
}

/** Takes back every kimono still lent for a booking and sends it to cleaning. Used when a visit is completed. */
export async function returnBookingKimonos(db: SqlDatabase, actor: string, bookingId: string, now: Date) {
  const { results } = await db
    .prepare("SELECT kimono_id FROM kimono_rentals WHERE booking_id = ? AND returned_at IS NULL")
    .bind(bookingId)
    .all<{ kimono_id: string }>();
  const at = now.toISOString();
  for (const { kimono_id: id } of results) {
    await db
      .prepare("UPDATE kimono_rentals SET returned_at = ?, returned_by = ? WHERE kimono_id = ? AND returned_at IS NULL")
      .bind(at, actor, id)
      .run();
    await db.prepare("UPDATE kimonos SET status = 'cleaning', updated_at = ? WHERE id = ? AND status = 'rented'").bind(at, id).run();
    await log(db, actor, id, "return", { to: "cleaning", bookingId }, now);
  }
  return results.length;
}

/** Plan quantities booked per date, for bookings that hold their places and are not no-shows. */
async function bookedPlans(db: SqlDatabase, from: string, to: string, now: Date) {
  const { results } = await db
    .prepare(`SELECT date, quote FROM bookings WHERE date BETWEEN ? AND ? AND status <> 'no_show' AND ${HOLDING()}`)
    .bind(from, to, now.toISOString())
    .all<{ date: string; quote: string }>();
  const byDate = new Map<string, Map<string, number>>();
  for (const row of results) {
    const plans = byDate.get(row.date) ?? new Map<string, number>();
    for (const line of (JSON.parse(row.quote) as Quote).lines) {
      if (line.kind === "plan") plans.set(line.id, (plans.get(line.id) ?? 0) + line.quantity);
    }
    byDate.set(row.date, plans);
  }
  return byDate;
}

/**
 * The shop's kimonos: what each one is, where it is (on the rail, on a guest, in the wash, in repair),
 * who wore it, and whether a day has more guests for a plan than kimonos to dress them in.
 */
export function createKimonoService(db: SqlDatabase, deps: { photos?: PhotoBucket } = {}) {
  const find = async (id: string) => {
    const row = await db.prepare(`${SELECT} WHERE k.id = ?`).bind(id).first<Row>();
    if (!row) throw new AdminError("not_found", "Không tìm thấy bộ kimono này.");
    return toKimono(row);
  };

  const clean = (input: KimonoInput) => {
    const code = input.code.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(code)) {
      throw new AdminError("invalid_input", "Mã chỉ gồm chữ, số và dấu gạch ngang, tối đa 20 ký tự (ví dụ F-012).");
    }
    if (!findPlan(input.planId)) throw new AdminError("invalid_input", "Hãy chọn gói của bộ kimono.");
    const size = input.size.trim().toUpperCase();
    if (size && !(KIMONO_SIZES as readonly string[]).includes(size)) throw new AdminError("invalid_input", "Size không hợp lệ.");
    return { code, planId: input.planId, size, color: input.color.trim().slice(0, 100), notes: input.notes.trim().slice(0, 500) };
  };

  const duplicate = (error: unknown) => /UNIQUE constraint failed: kimonos\.code/.test(String(error));

  /** Moves a kimono from one of `from` to `to`, or explains why it cannot. */
  const move = async (user: AdminUser, id: string, from: KimonoStatus[], to: KimonoStatus, now: Date) => {
    const { meta } = await db
      .prepare(`UPDATE kimonos SET status = ?, updated_at = ? WHERE id = ? AND status IN (${from.map(() => "?").join(", ")})`)
      .bind(to, now.toISOString(), id, ...from)
      .run();
    if (meta.changes !== 1) {
      const current = await find(id);
      throw new AdminError("invalid_state", `Bộ ${current.code} đang ${STATUS_LABEL[current.status]}, không đổi được.`);
    }
  };

  /** Kimonos per plan, retired ones left out, in the order of the price list. */
  const stock = async (): Promise<StockRow[]> => {
    const { results } = await db
      .prepare("SELECT plan_id, status, COUNT(*) AS count FROM kimonos WHERE status <> 'retired' GROUP BY plan_id, status")
      .bind()
      .all<{ plan_id: string; status: KimonoStatus; count: number }>();
    const rows = new Map<string, StockRow>();
    for (const r of results) {
      const row = rows.get(r.plan_id) ?? { planId: r.plan_id, total: 0, available: 0, rented: 0, cleaning: 0, repair: 0 };
      const count = Number(r.count);
      row.total += count;
      if (r.status !== "retired") row[r.status] += count;
      rows.set(r.plan_id, row);
    }
    return [...rows.values()].sort((a, b) => (PLAN_ORDER.get(a.planId) ?? 99) - (PLAN_ORDER.get(b.planId) ?? 99));
  };

  return {
    async list(filter: KimonoFilter = {}) {
      const where: string[] = [];
      const params: unknown[] = [];
      const equal = (column: string, value: string | undefined) => {
        if (!value) return;
        where.push(`${column} = ?`);
        params.push(value);
      };
      equal("k.plan_id", filter.planId);
      equal("k.status", filter.status);
      equal("k.size", filter.size);
      if (filter.query?.trim()) {
        const like = `%${escapeLike(filter.query.trim())}%`;
        where.push("(k.code LIKE ? ESCAPE '\\' OR k.color LIKE ? ESCAPE '\\' OR k.notes LIKE ? ESCAPE '\\')");
        params.push(like, like, like);
      }
      const { results } = await db
        .prepare(`${SELECT} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY k.code`)
        .bind(...params)
        .all<Row>();
      return results.map(toKimono);
    },

    /** One kimono, what happened to it, and who wore it, newest first. */
    async get(id: string) {
      const kimono = await find(id);
      const [history, rentals] = await Promise.all([
        db
          .prepare("SELECT at, actor, action, detail FROM kimono_log WHERE kimono_id = ? ORDER BY id")
          .bind(id)
          .all<{ at: string; actor: string; action: string; detail: string }>(),
        db
          .prepare(
            `SELECT r.booking_id, b.reference, b.contact_name, b.date, r.out_at, r.out_by, r.returned_at, r.returned_by
             FROM kimono_rentals r LEFT JOIN bookings b ON b.id = r.booking_id
             WHERE r.kimono_id = ? ORDER BY r.out_at DESC LIMIT 50`,
          )
          .bind(id)
          .all<{
            booking_id: string;
            reference: string | null;
            contact_name: string | null;
            date: string | null;
            out_at: string;
            out_by: string;
            returned_at: string | null;
            returned_by: string | null;
          }>(),
      ]);
      return {
        kimono,
        history: history.results.map((h): KimonoLogEntry => ({ ...h, detail: JSON.parse(h.detail) as Record<string, unknown> })),
        rentals: rentals.results.map(
          (r): RentalRecord => ({
            bookingId: r.booking_id,
            bookingReference: r.reference,
            guestName: r.contact_name,
            date: r.date,
            outAt: r.out_at,
            outBy: r.out_by,
            returnedAt: r.returned_at,
            returnedBy: r.returned_by,
          }),
        ),
      };
    },

    async create(user: AdminUser, input: KimonoInput, now: Date) {
      const values = clean(input);
      const id = crypto.randomUUID();
      const at = now.toISOString();
      try {
        await db
          .prepare(
            `INSERT INTO kimonos (id, code, plan_id, size, color, notes, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 'available', ?, ?)`,
          )
          .bind(id, values.code, values.planId, values.size, values.color, values.notes, at, at)
          .run();
      } catch (error) {
        if (duplicate(error)) throw new AdminError("invalid_input", `Mã ${values.code} đã có trong kho.`);
        throw error;
      }
      await log(db, user.email, id, "create", values, now);
      return find(id);
    },

    async update(user: AdminUser, id: string, input: KimonoInput, now: Date) {
      const before = await find(id);
      const values = clean(input);
      try {
        await db
          .prepare("UPDATE kimonos SET code = ?, plan_id = ?, size = ?, color = ?, notes = ?, updated_at = ? WHERE id = ?")
          .bind(values.code, values.planId, values.size, values.color, values.notes, now.toISOString(), id)
          .run();
      } catch (error) {
        if (duplicate(error)) throw new AdminError("invalid_input", `Mã ${values.code} đã có trong kho.`);
        throw error;
      }
      const changed = Object.fromEntries(
        (Object.keys(values) as (keyof typeof values)[])
          .filter((key) => values[key] !== before[key])
          .map((key) => [key, values[key]]),
      );
      if (Object.keys(changed).length) await log(db, user.email, id, "edit", changed, now);
      return find(id);
    },

    /** Sets a status by hand. A lent kimono changes only when it is returned; only the owner retires one. */
    async setStatus(user: AdminUser, id: string, status: ManualStatus, now: Date) {
      if (!["available", "cleaning", "repair", "retired"].includes(status)) {
        throw new AdminError("invalid_input", "Trạng thái không hợp lệ.");
      }
      const before = await find(id);
      if (before.status === status) return before;
      if (status === "retired" || before.status === "retired") requireOwner(user);
      await move(user, id, ["available", "cleaning", "repair", "retired"], status, now);
      await log(db, user.email, id, "status", { from: before.status, to: status }, now);
      return find(id);
    },

    /** Everything that came back from the wash goes back on the rail. Returns how many. */
    async markAllCleaned(user: AdminUser, now: Date) {
      const { results } = await db.prepare("SELECT id FROM kimonos WHERE status = 'cleaning'").bind().all<{ id: string }>();
      let done = 0;
      for (const { id } of results) {
        const { meta } = await db
          .prepare("UPDATE kimonos SET status = 'available', updated_at = ? WHERE id = ? AND status = 'cleaning'")
          .bind(now.toISOString(), id)
          .run();
        if (meta.changes !== 1) continue;
        await log(db, user.email, id, "status", { from: "cleaning", to: "available" }, now);
        done += 1;
      }
      return done;
    },

    /** Kimonos per plan, retired ones left out, in the order of the price list. */
    stock,

    /** Kimonos lent for a booking, still out or already back. */
    async forBooking(bookingId: string) {
      const { results } = await db
        .prepare(
          `SELECT k.*, r.booking_id, NULL AS booking_reference, NULL AS guest_name, r.out_at, r.returned_at
           FROM kimono_rentals r JOIN kimonos k ON k.id = r.kimono_id
           WHERE r.booking_id = ? ORDER BY r.out_at, k.code`,
        )
        .bind(bookingId)
        .all<Row & { returned_at: string | null }>();
      return results.map((row) => ({ ...toKimono(row), rental: null, returnedAt: row.returned_at }));
    },

    /** Lends a kimono on the rail to a guest of a confirmed booking or one who has arrived. */
    async assign(user: AdminUser, bookingId: string, kimonoId: string, now: Date) {
      const booking = await db
        .prepare("SELECT status, reference FROM bookings WHERE id = ?")
        .bind(bookingId)
        .first<{ status: BookingStatus; reference: string }>();
      if (!booking) throw new AdminError("not_found", "Không tìm thấy lịch hẹn này.");
      if (booking.status !== "confirmed" && booking.status !== "checked_in") {
        throw new AdminError("invalid_state", "Chỉ gán kimono cho lịch hẹn đã xác nhận hoặc khách đang ở tiệm.");
      }
      await move(user, kimonoId, ["available"], "rented", now);
      await db
        .prepare("INSERT INTO kimono_rentals (kimono_id, booking_id, out_at, out_by) VALUES (?, ?, ?, ?)")
        .bind(kimonoId, bookingId, now.toISOString(), user.email)
        .run();
      await log(db, user.email, kimonoId, "rent", { bookingId, reference: booking.reference }, now);
      return find(kimonoId);
    },

    /** The guest brought a kimono back: to the wash, straight to the rail, or to repair. */
    async returnKimono(user: AdminUser, kimonoId: string, to: "cleaning" | "available" | "repair", now: Date) {
      if (!["cleaning", "available", "repair"].includes(to)) throw new AdminError("invalid_input", "Trạng thái không hợp lệ.");
      await move(user, kimonoId, ["rented"], to, now);
      await db
        .prepare("UPDATE kimono_rentals SET returned_at = ?, returned_by = ? WHERE kimono_id = ? AND returned_at IS NULL")
        .bind(now.toISOString(), user.email, kimonoId)
        .run();
      await log(db, user.email, kimonoId, "return", { to }, now);
      return find(kimonoId);
    },

    /** Undoes a kimono given to the wrong guest: it goes back on the rail and the loan is forgotten. */
    async unassign(user: AdminUser, kimonoId: string, now: Date) {
      const before = await find(kimonoId);
      await move(user, kimonoId, ["rented"], "available", now);
      await db.prepare("DELETE FROM kimono_rentals WHERE kimono_id = ? AND returned_at IS NULL").bind(kimonoId).run();
      await log(db, user.email, kimonoId, "unassign", { bookingId: before.rental?.bookingId, reference: before.rental?.bookingReference }, now);
      return find(kimonoId);
    },

    /** For each plan booked on `date`: guests against kimonos. Shortages first. */
    async dayDemand(date: string, now: Date): Promise<PlanDemand[]> {
      const [booked, inventory] = await Promise.all([bookedPlans(db, date, date, now), stock()]);
      const byPlan = new Map(inventory.map((s) => [s.planId, s]));
      const rows = [...(booked.get(date) ?? new Map<string, number>())].map(([planId, count]): PlanDemand => {
        const s = byPlan.get(planId);
        const usable = s ? s.available + s.rented + s.cleaning : 0;
        return { planId, booked: count, usable, ready: s?.available ?? 0, registered: Boolean(s), short: Boolean(s) && count > usable };
      });
      return rows.sort(
        (a, b) => Number(b.short) - Number(a.short) || b.booked - a.booked || (PLAN_ORDER.get(a.planId) ?? 99) - (PLAN_ORDER.get(b.planId) ?? 99),
      );
    },

    /** Dates of a month on which some plan has more guests than usable kimonos. */
    async monthShortages(month: string, now: Date) {
      const dates = monthDates(month);
      const [booked, inventory] = await Promise.all([bookedPlans(db, dates[0], dates[dates.length - 1], now), stock()]);
      const usable = new Map(inventory.map((s) => [s.planId, s.available + s.rented + s.cleaning]));
      return dates.filter((date) =>
        [...(booked.get(date) ?? [])].some(([planId, count]) => usable.has(planId) && count > (usable.get(planId) ?? 0)),
      );
    },

    /** Stores a new photo of a kimono in R2 and removes the old one. JPEG, PNG or WebP up to 5 MB. */
    async setPhoto(user: AdminUser, id: string, bytes: ArrayBuffer, contentType: string, now: Date) {
      if (!deps.photos) throw new AdminError("invalid_state", "Chưa bật nơi lưu ảnh (Cloudflare R2, binding KIMONO_PHOTOS).");
      const extension = PHOTO_TYPES[contentType];
      if (!extension) throw new AdminError("invalid_input", "Ảnh phải là JPEG, PNG hoặc WebP.");
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_PHOTO_BYTES) throw new AdminError("invalid_input", "Ảnh phải nhỏ hơn 5 MB.");
      const before = await find(id);
      const key = `kimonos/${id}/${crypto.randomUUID()}.${extension}`;
      await deps.photos.put(key, bytes, { httpMetadata: { contentType } });
      await db.prepare("UPDATE kimonos SET photo_key = ?, updated_at = ? WHERE id = ?").bind(key, now.toISOString(), id).run();
      if (before.photoKey) await deps.photos.delete(before.photoKey).catch(() => undefined);
      await log(db, user.email, id, "photo", {}, now);
      return find(id);
    },

    /** A stored photo, for the admin only. */
    async photo(key: string) {
      if (!deps.photos || !PHOTO_KEY.test(key)) return null;
      return deps.photos.get(key);
    },
  };
}

export type KimonoService = ReturnType<typeof createKimonoService>;
