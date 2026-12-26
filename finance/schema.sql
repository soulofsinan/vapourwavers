CREATE TABLE IF NOT EXISTS customers (
 id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 150),
 phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS entries (
 id TEXT PRIMARY KEY, customer_id TEXT REFERENCES customers(id),
 kind TEXT NOT NULL CHECK(kind IN ('sale','payment','expense','opening')),
 service TEXT NOT NULL DEFAULT '' CHECK(service IN ('','video','design','other')),
 date TEXT NOT NULL, title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
 qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 10000),
 unit INTEGER NOT NULL CHECK(unit BETWEEN 0 AND 1000000000),
 amount INTEGER GENERATED ALWAYS AS (qty * unit) STORED,
 method TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT (datetime('now')), voided_at TEXT,
 matter TEXT NOT NULL DEFAULT '', replaced_by TEXT,
 work_type TEXT NOT NULL DEFAULT '', shoot_date TEXT NOT NULL DEFAULT '',
 CHECK((kind='expense' AND customer_id IS NULL) OR (kind<>'expense' AND customer_id IS NOT NULL)),
 CHECK(kind='sale' OR (qty=1 AND service='')),
 CHECK(kind<>'sale' OR service<>'')
);
CREATE INDEX IF NOT EXISTS entries_customer_date ON entries(customer_id,date);
CREATE INDEX IF NOT EXISTS entries_date ON entries(date);

CREATE TABLE IF NOT EXISTS schedules (
 id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 150),
 date TEXT NOT NULL, time TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '',
 note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','completed','cancelled')),
 created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS schedules_date ON schedules(date,time);
CREATE INDEX IF NOT EXISTS schedules_customer ON schedules(customer_id);
