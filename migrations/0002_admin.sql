-- Admin: what happened to each booking at the shop, capacity set by the shop, and an audit log.

ALTER TABLE bookings ADD COLUMN source TEXT NOT NULL DEFAULT 'web';
ALTER TABLE bookings ADD COLUMN checked_in_at TEXT;
ALTER TABLE bookings ADD COLUMN completed_at TEXT;
ALTER TABLE bookings ADD COLUMN balance_amount INTEGER;
ALTER TABLE bookings ADD COLUMN balance_method TEXT;
ALTER TABLE bookings ADD COLUMN no_show_at TEXT;
ALTER TABLE bookings ADD COLUMN cancelled_at TEXT;
ALTER TABLE bookings ADD COLUMN cancel_reason TEXT;
ALTER TABLE bookings ADD COLUMN refund_amount INTEGER;
ALTER TABLE bookings ADD COLUMN refund_reference TEXT;
ALTER TABLE bookings ADD COLUMN internal_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE bookings ADD COLUMN reminder_sent_at TEXT;
ALTER TABLE bookings ADD COLUMN confirmation_sent_at TEXT;

-- Guests the shop can take. time '*' covers the whole day; a slot's own row wins over it.
-- capacity 0 closes the day or the slot.
CREATE TABLE slot_capacity (
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT,
  updated_by TEXT,
  PRIMARY KEY (date, time)
);

-- Shop-wide settings, such as default_capacity.
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Who did what in the admin, and when.
CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  booking_id TEXT,
  detail TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX audit_log_by_booking ON audit_log (booking_id, at);
