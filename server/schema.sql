CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  request_key TEXT NOT NULL UNIQUE,
  payload_hash TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'sent', 'failed', 'uncertain')),
  created_at INTEGER NOT NULL,
  telegram_message_id INTEGER
);
CREATE TABLE IF NOT EXISTS order_attempts (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS order_attempts_scope_time ON order_attempts(scope, created_at);
CREATE INDEX IF NOT EXISTS order_attempts_time ON order_attempts(created_at);
CREATE TABLE IF NOT EXISTS order_duplicate_guards (
  fingerprint TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS order_duplicate_expiry ON order_duplicate_guards(expires_at);
