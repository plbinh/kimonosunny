import { describe, expect, it } from "vitest";

import { createSqlBookingStore } from "./sql-store";
import { createBookingStore, type BookingStore } from "./store";
import { createTestDatabase } from "./test-database";
import type { Booking } from "./types";

const t0 = new Date("2026-12-01T00:00:00Z");
const at = (minutes: number) => new Date(t0.getTime() + minutes * 60_000);

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: crypto.randomUUID(),
    reference: `SK-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    status: "pending",
    createdAt: t0.toISOString(),
    holdExpiresAt: at(15).toISOString(),
    date: "2026-12-02",
    time: "13:00",
    guests: 2,
    quote: {
      lines: [{ kind: "plan", id: "standard", name: "Standard Kimono", quantity: 2, unitPrice: 6000, amount: 12000, fromPrice: false }],
      guests: 2,
      total: 12000,
      deposit: 3600,
      balance: 8400,
      depositRate: 0.3,
      hasRangePrice: false,
    },
    contact: { name: "Mai Tran", email: "mai@example.com", phone: "+81 90 0000 0000", notes: "Long hair" },
    locale: "ja",
    ...overrides,
  };
}

const paid = (reference = "pi_1") => ({
  provider: "stripe" as const,
  reference,
  amount: 3600,
  currency: "JPY",
  paidAt: at(3).toISOString(),
});

describe.each([
  ["in memory", () => createBookingStore()],
  ["SQL (D1)", () => createSqlBookingStore(createTestDatabase())],
])("%s booking store", (_name, makeStore: () => BookingStore) => {
  it("keeps every field of a booking", async () => {
    const store = makeStore();
    const original = booking();
    expect(await store.insertIfFits(original, 8, t0)).toBe("inserted");
    expect(await store.get(original.id)).toEqual(original);
    expect(await store.get(crypto.randomUUID())).toBeNull();
  });

  it("counts confirmed bookings and active holds, not expired holds", async () => {
    const store = makeStore();
    const confirmed = booking({ guests: 3 });
    await store.insertIfFits(confirmed, 8, t0);
    await store.confirmIfFits(confirmed.id, paid(), 8, at(3));
    await store.insertIfFits(booking({ guests: 2 }), 8, t0);
    await store.insertIfFits(booking({ guests: 1, time: "14:00" }), 8, t0);

    const during = await store.heldGuests("2026-12-02", "2026-12-02", at(5));
    expect(during.get("2026-12-02 13:00")).toBe(5);
    expect(during.get("2026-12-02 14:00")).toBe(1);

    const after = await store.heldGuests("2026-12-02", "2026-12-02", at(20));
    expect(after.get("2026-12-02 13:00")).toBe(3);
    expect(after.get("2026-12-02 14:00")).toBeUndefined();
    expect((await store.heldGuests("2026-12-03", "2026-12-31", at(5))).size).toBe(0);
  });

  it("releases the places of a cancelled booking and keeps those of a guest who arrived", async () => {
    const store = makeStore();
    await store.insertIfFits(booking({ guests: 3, status: "cancelled" }), 8, t0);
    await store.insertIfFits(booking({ guests: 2, status: "checked_in", holdExpiresAt: t0.toISOString() }), 8, t0);
    expect((await store.heldGuests("2026-12-02", "2026-12-02", at(30))).get("2026-12-02 13:00")).toBe(2);
  });

  it("adds a booking only while the slot still fits it", async () => {
    const store = makeStore();
    expect(await store.insertIfFits(booking({ guests: 6 }), 8, t0)).toBe("inserted");
    expect(await store.insertIfFits(booking({ guests: 3 }), 8, t0)).toBe("full");
    expect(await store.insertIfFits(booking({ guests: 2 }), 8, t0)).toBe("inserted");
    expect(await store.insertIfFits(booking({ guests: 3 }), 8, at(16))).toBe("inserted");
  });

  it("reports a reference that is already taken", async () => {
    const store = makeStore();
    await store.insertIfFits(booking({ reference: "SK-AAAAAA" }), 8, t0);
    expect(await store.insertIfFits(booking({ reference: "SK-AAAAAA" }), 8, t0)).toBe("duplicate");
  });

  it("renews a hold only if the slot still fits the booking", async () => {
    const store = makeStore();
    const first = booking({ guests: 3 });
    await store.insertIfFits(first, 8, t0);
    expect(await store.renewHoldIfFits(first.id, at(35).toISOString(), 8, at(20))).toBe(true);
    expect((await store.get(first.id))?.holdExpiresAt).toBe(at(35).toISOString());

    await store.insertIfFits(booking({ guests: 6, holdExpiresAt: at(51).toISOString() }), 8, at(36));
    expect(await store.renewHoldIfFits(first.id, at(52).toISOString(), 8, at(37))).toBe(false);
  });

  it("confirms a pending booking once, with its payment", async () => {
    const store = makeStore();
    const pending = booking();
    await store.insertIfFits(pending, 8, t0);
    expect(await store.confirmIfFits(pending.id, paid(), 8, at(3))).toBe(true);
    expect(await store.get(pending.id)).toEqual({ ...pending, status: "confirmed", payment: paid() });
    expect(await store.confirmIfFits(pending.id, paid("pi_2"), 8, at(4))).toBe(false);
  });

  it("does not confirm an expired hold whose places were taken", async () => {
    const store = makeStore();
    const late = booking({ guests: 3 });
    await store.insertIfFits(late, 8, t0);
    await store.insertIfFits(booking({ guests: 6, holdExpiresAt: at(31).toISOString() }), 8, at(16));
    expect(await store.confirmIfFits(late.id, paid(), 8, at(18))).toBe(false);
    expect((await store.get(late.id))?.status).toBe("pending");
  });

  it("moves a confirmed booking only into a slot that still fits it", async () => {
    const store = makeStore();
    const moving = booking();
    await store.insertIfFits(moving, 8, t0);
    await store.confirmIfFits(moving.id, paid(), 8, at(3));
    await store.insertIfFits(booking({ time: "14:00", guests: 5 }), 8, t0);

    expect(await store.moveIfFits(moving.id, "2026-12-02", "14:00", 6, at(5))).toBe(false);
    expect(await store.moveIfFits(moving.id, "2026-12-02", "14:00", 7, at(5))).toBe(true);
    expect(await store.get(moving.id)).toMatchObject({ date: "2026-12-02", time: "14:00", status: "confirmed" });
    expect((await store.heldGuests("2026-12-02", "2026-12-02", at(5))).get("2026-12-02 13:00")).toBeUndefined();

    const pending = booking({ time: "15:00" });
    await store.insertIfFits(pending, 8, t0);
    expect(await store.moveIfFits(pending.id, "2026-12-03", "10:00", 8, at(5))).toBe(false);
  });
});

describe("SQL booking store capacity", () => {
  it("reads the default capacity and the rules the shop set", async () => {
    const db = createTestDatabase();
    const store = createSqlBookingStore(db);
    expect(await store.capacity("2026-12-01", "2026-12-31")).toEqual({ defaultCapacity: null, rules: new Map() });

    await db.prepare("INSERT INTO settings (key, value) VALUES ('default_capacity', '6')").bind().run();
    await db.prepare("INSERT INTO slot_capacity (date, time, capacity, note) VALUES (?, ?, ?, ?)").bind("2026-12-24", "*", 0, "Holiday").run();
    await db.prepare("INSERT INTO slot_capacity (date, time, capacity, note) VALUES (?, ?, ?, ?)").bind("2026-12-02", "13:00", 3, "").run();
    await db.prepare("INSERT INTO slot_capacity (date, time, capacity, note) VALUES (?, ?, ?, ?)").bind("2027-01-02", "*", 4, "").run();

    expect(await store.capacity("2026-12-01", "2026-12-31")).toEqual({
      defaultCapacity: 6,
      rules: new Map([
        ["2026-12-02 13:00", 3],
        ["2026-12-24 *", 0],
      ]),
    });
  });
});
