-- The shop's kimonos, who wore each one, and what happened to it.

-- One row per kimono. status: available, rented, cleaning, repair or retired.
-- photo_key is the object's key in the R2 bucket bound as KIMONO_PHOTOS.
CREATE TABLE kimonos (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  plan_id TEXT NOT NULL,
  size TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  photo_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX kimonos_by_plan ON kimonos (plan_id, status);

-- A kimono lent to a guest of a booking, until it comes back.
CREATE TABLE kimono_rentals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kimono_id TEXT NOT NULL,
  booking_id TEXT NOT NULL,
  out_at TEXT NOT NULL,
  out_by TEXT NOT NULL,
  returned_at TEXT,
  returned_by TEXT
);

CREATE INDEX kimono_rentals_by_kimono ON kimono_rentals (kimono_id, out_at);
CREATE INDEX kimono_rentals_by_booking ON kimono_rentals (booking_id);
-- A kimono is on one guest at a time.
CREATE UNIQUE INDEX kimono_rentals_open ON kimono_rentals (kimono_id) WHERE returned_at IS NULL;

-- Who did what to each kimono, and when.
CREATE TABLE kimono_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kimono_id TEXT NOT NULL,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX kimono_log_by_kimono ON kimono_log (kimono_id, id);
