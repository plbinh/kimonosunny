-- Bookings made on the website. Times are ISO 8601 strings in UTC, so they compare as text.
-- A booking holds its places while it is confirmed, or while it is pending and its hold has not expired.
CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  hold_expires_at TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  guests INTEGER NOT NULL,
  locale TEXT NOT NULL,
  quote TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_notes TEXT NOT NULL DEFAULT '',
  payment_provider TEXT,
  payment_reference TEXT,
  payment_amount INTEGER,
  payment_currency TEXT,
  paid_at TEXT
);

CREATE INDEX bookings_by_slot ON bookings (date, time);

-- One payment can only ever confirm one booking.
CREATE UNIQUE INDEX bookings_by_payment ON bookings (payment_provider, payment_reference)
  WHERE payment_reference IS NOT NULL;
