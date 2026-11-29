import { beforeEach, describe, expect, it } from "vitest";

import { createBookingService } from "@/lib/booking/service";
import { createSqlBookingStore, type SqlDatabase } from "@/lib/booking/sql-store";
import { createTestDatabase } from "@/lib/booking/test-database";
import type { BookingRequest } from "@/lib/booking/types";

import type { AdminUser } from "./errors";
import { createKimonoService, type KimonoInput, type KimonoService, type PhotoBucket } from "./kimono";
import { createAdminService } from "./service";

const owner: AdminUser = { email: "owner@example.com", role: "owner" };
const staff: AdminUser = { email: "staff@example.com", role: "staff" };
const nineAmTokyo = new Date("2026-12-01T00:00:00Z");
const later = (minutes: number) => new Date(nineAmTokyo.getTime() + minutes * 60_000);

const input = (overrides: Partial<KimonoInput> = {}): KimonoInput => ({
  code: "F-001",
  planId: "furisode",
  size: "M",
  color: "Đỏ, hoa anh đào",
  notes: "",
  ...overrides,
});

/** Keeps photos in memory, like an R2 bucket. */
function memoryBucket() {
  const objects = new Map<string, { bytes: ArrayBuffer; contentType?: string }>();
  const bucket: PhotoBucket = {
    async put(key, value, options) {
      objects.set(key, { bytes: value, contentType: options?.httpMetadata?.contentType });
    },
    async get(key) {
      const object = objects.get(key);
      return object
        ? { body: new Response(object.bytes).body!, httpMetadata: { contentType: object.contentType } }
        : null;
    },
    async delete(key) {
      objects.delete(key);
    },
  };
  return { bucket, objects };
}

describe("kimono inventory", () => {
  let db: SqlDatabase;
  let kimonos: KimonoService;
  const bookings = () => createBookingService(createSqlBookingStore(db), { baseline: () => 0 });

  const paidBooking = async (overrides: Partial<BookingRequest> = {}) => {
    const booking = await bookings().createBooking(
      {
        items: [{ planId: "furisode", quantity: 2 }],
        photoshootId: null,
        date: "2026-12-01",
        time: "13:00",
        contact: { name: "Mai Tran", email: "mai@example.com", phone: "+84 912 345 678", notes: "" },
        locale: "en",
        ...overrides,
      },
      nineAmTokyo,
    );
    return bookings().confirmBooking(
      booking.id,
      { provider: "demo", reference: `demo_${booking.reference}`, amount: booking.quote.deposit, currency: "JPY" },
      later(1),
    );
  };

  beforeEach(() => {
    db = createTestDatabase();
    kimonos = createKimonoService(db);
  });

  it("adds kimonos with a unique code to a plan", async () => {
    const added = await kimonos.create(staff, input({ code: " f-001 " }), nineAmTokyo);
    expect(added).toMatchObject({ code: "F-001", planId: "furisode", size: "M", status: "available", photoKey: null });

    await expect(kimonos.create(staff, input({ code: "F-001" }), nineAmTokyo)).rejects.toMatchObject({ code: "invalid_input" });
    await expect(kimonos.create(staff, input({ code: "F-002", planId: "tuxedo" }), nineAmTokyo)).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(kimonos.create(staff, input({ code: "F-002", size: "XXXL" }), nineAmTokyo)).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(kimonos.create(staff, input({ code: "F 002!" }), nineAmTokyo)).rejects.toMatchObject({ code: "invalid_input" });

    const edited = await kimonos.update(staff, added.id, input({ code: "F-001", size: "L", color: "Đỏ" }), later(1));
    expect(edited).toMatchObject({ size: "L", color: "Đỏ", status: "available" });
  });

  it("lists kimonos by plan, status, size or a search", async () => {
    await kimonos.create(staff, input(), nineAmTokyo);
    const blue = await kimonos.create(staff, input({ code: "F-002", color: "Xanh navy" }), nineAmTokyo);
    await kimonos.create(staff, input({ code: "S-001", planId: "standard", size: "S" }), nineAmTokyo);
    await kimonos.setStatus(staff, blue.id, "repair", later(1));

    const codes = async (filter: Parameters<KimonoService["list"]>[0]) => (await kimonos.list(filter)).map((k) => k.code);
    expect(await codes({})).toEqual(["F-001", "F-002", "S-001"]);
    expect(await codes({ planId: "furisode" })).toEqual(["F-001", "F-002"]);
    expect(await codes({ status: "repair" })).toEqual(["F-002"]);
    expect(await codes({ size: "S" })).toEqual(["S-001"]);
    expect(await codes({ query: "navy" })).toEqual(["F-002"]);
    expect(await codes({ query: "s-0" })).toEqual(["S-001"]);
  });

  it("lends kimonos to a guest at the counter and takes them back for cleaning", async () => {
    const booking = await paidBooking();
    const first = await kimonos.create(staff, input(), nineAmTokyo);
    const second = await kimonos.create(staff, input({ code: "F-002" }), nineAmTokyo);

    await kimonos.assign(staff, booking.id, first.id, later(10));
    await kimonos.assign(staff, booking.id, second.id, later(11));
    await expect(kimonos.assign(staff, booking.id, first.id, later(12))).rejects.toMatchObject({ code: "invalid_state" });

    const lent = await kimonos.forBooking(booking.id);
    expect(lent.map((k) => [k.code, k.status])).toEqual([
      ["F-001", "rented"],
      ["F-002", "rented"],
    ]);
    expect((await kimonos.list({ status: "rented" }))[0].rental).toMatchObject({
      bookingId: booking.id,
      bookingReference: booking.reference,
      guestName: "Mai Tran",
    });

    await kimonos.returnKimono(staff, first.id, "cleaning", later(300));
    expect((await kimonos.get(first.id)).kimono).toMatchObject({ status: "cleaning", rental: null });
    expect(await kimonos.markAllCleaned(staff, later(400))).toBe(1);
    expect((await kimonos.get(first.id)).kimono.status).toBe("available");

    const { rentals } = await kimonos.get(first.id);
    expect(rentals).toEqual([
      expect.objectContaining({ bookingId: booking.id, bookingReference: booking.reference, returnedAt: later(300).toISOString() }),
    ]);
  });

  it("sends a booking's kimonos to cleaning when the visit is completed", async () => {
    const booking = await paidBooking();
    const first = await kimonos.create(staff, input(), nineAmTokyo);
    const second = await kimonos.create(staff, input({ code: "F-002" }), nineAmTokyo);
    await kimonos.assign(staff, booking.id, first.id, later(10));
    await kimonos.assign(staff, booking.id, second.id, later(11));
    await kimonos.returnKimono(staff, second.id, "repair", later(200));

    const admin = createAdminService(db, { refund: async () => ({ reference: "re_1" }) });
    await admin.complete(staff, booking.id, { amount: 0, method: "cash" }, later(300));

    expect((await kimonos.get(first.id)).kimono.status).toBe("cleaning");
    expect((await kimonos.get(second.id)).kimono.status).toBe("repair");
    expect((await kimonos.list({ status: "rented" })).length).toBe(0);
  });

  it("only lends a kimono that is ready, to a booking that is still on", async () => {
    const booking = await paidBooking();
    const torn = await kimonos.create(staff, input(), nineAmTokyo);
    await kimonos.setStatus(staff, torn.id, "repair", later(1));
    await expect(kimonos.assign(staff, booking.id, torn.id, later(10))).rejects.toMatchObject({ code: "invalid_state" });

    const ready = await kimonos.create(staff, input({ code: "F-002" }), nineAmTokyo);
    const admin = createAdminService(db, { refund: async () => ({ reference: "re_1" }) });
    await admin.cancel(owner, booking.id, { reason: "", refund: "none" }, later(5));
    await expect(kimonos.assign(staff, booking.id, ready.id, later(10))).rejects.toMatchObject({ code: "invalid_state" });
    await expect(kimonos.assign(staff, crypto.randomUUID(), ready.id, later(10))).rejects.toMatchObject({ code: "not_found" });
  });

  it("undoes a kimono given by mistake", async () => {
    const booking = await paidBooking();
    const kimono = await kimonos.create(staff, input(), nineAmTokyo);
    await kimonos.assign(staff, booking.id, kimono.id, later(10));
    await kimonos.unassign(staff, kimono.id, later(11));

    expect((await kimonos.get(kimono.id)).kimono.status).toBe("available");
    expect(await kimonos.forBooking(booking.id)).toEqual([]);
    expect((await kimonos.get(kimono.id)).history.map((h) => h.action)).toEqual(["create", "rent", "unassign"]);
  });

  it("changes a status by hand, except for a lent kimono, and lets only the owner retire one", async () => {
    const booking = await paidBooking();
    const lent = await kimonos.create(staff, input(), nineAmTokyo);
    await kimonos.assign(staff, booking.id, lent.id, later(10));
    await expect(kimonos.setStatus(staff, lent.id, "available", later(11))).rejects.toMatchObject({ code: "invalid_state" });

    const old = await kimonos.create(staff, input({ code: "F-002" }), nineAmTokyo);
    await expect(kimonos.setStatus(staff, old.id, "retired", later(11))).rejects.toMatchObject({ code: "forbidden" });
    await kimonos.setStatus(owner, old.id, "retired", later(11));

    expect(await kimonos.stock()).toEqual([{ planId: "furisode", total: 1, available: 0, rented: 1, cleaning: 0, repair: 0 }]);
    expect((await kimonos.get(old.id)).history.at(-1)).toMatchObject({
      action: "status",
      actor: owner.email,
      detail: { from: "available", to: "retired" },
    });
  });

  it("warns when a day has more guests for a plan than kimonos the shop can use", async () => {
    await paidBooking({ items: [{ planId: "furisode", quantity: 2 }, { planId: "standard", quantity: 1 }] });
    await paidBooking({ items: [{ planId: "furisode", quantity: 1 }], time: "14:00", date: "2026-12-05" });
    await kimonos.create(staff, input(), nineAmTokyo);
    const torn = await kimonos.create(staff, input({ code: "F-002" }), nineAmTokyo);
    await kimonos.setStatus(staff, torn.id, "repair", later(1));

    const day = await kimonos.dayDemand("2026-12-01", later(5));
    expect(day).toEqual([
      { planId: "furisode", booked: 2, usable: 1, ready: 1, registered: true, short: true },
      { planId: "standard", booked: 1, usable: 0, ready: 0, registered: false, short: false },
    ]);
    expect(await kimonos.monthShortages("2026-12", later(5))).toEqual(["2026-12-01"]);
  });

  it("keeps one photo per kimono", async () => {
    const { bucket, objects } = memoryBucket();
    const withPhotos = createKimonoService(db, { photos: bucket });
    const kimono = await withPhotos.create(staff, input(), nineAmTokyo);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer;

    const first = await withPhotos.setPhoto(staff, kimono.id, jpeg, "image/jpeg", later(1));
    const second = await withPhotos.setPhoto(staff, kimono.id, jpeg, "image/jpeg", later(2));
    expect(first.photoKey).toMatch(new RegExp(`^kimonos/${kimono.id}/`));
    expect(second.photoKey).not.toBe(first.photoKey);
    expect([...objects.keys()]).toEqual([second.photoKey]);
    expect(objects.get(second.photoKey!)?.contentType).toBe("image/jpeg");
    expect(await withPhotos.photo(second.photoKey!)).not.toBeNull();
    expect(await withPhotos.photo("kimonos/other/x.jpg")).toBeNull();

    await expect(withPhotos.setPhoto(staff, kimono.id, jpeg, "text/html", later(3))).rejects.toMatchObject({ code: "invalid_input" });
    await expect(withPhotos.setPhoto(staff, kimono.id, new ArrayBuffer(6 * 1024 * 1024), "image/jpeg", later(3))).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(kimonos.setPhoto(staff, kimono.id, jpeg, "image/jpeg", later(3))).rejects.toMatchObject({ code: "invalid_state" });
  });
});
