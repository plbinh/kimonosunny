-- Links guests use to change or cancel their booking, and payment notices sent by Stripe and PayPal.

-- One row per link sent in an email. Only a hash of the link's secret is kept.
CREATE TABLE manage_tokens (
  token_hash TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX manage_tokens_by_booking ON manage_tokens (booking_id);

-- Each webhook event once: what it did, and whether the shop has dealt with it.
CREATE TABLE payment_events (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  type TEXT NOT NULL,
  booking_id TEXT,
  received_at TEXT NOT NULL,
  outcome TEXT NOT NULL,
  needs_action INTEGER NOT NULL DEFAULT 0,
  detail TEXT NOT NULL DEFAULT '{}',
  resolved_at TEXT,
  resolved_by TEXT,
  PRIMARY KEY (provider, event_id)
);

CREATE INDEX payment_events_by_time ON payment_events (received_at);
