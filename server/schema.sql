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

-- Separate from the transport status in orders; safe to apply to an existing DB.
CREATE TABLE IF NOT EXISTS order_workflow (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  tracking_token TEXT NOT NULL UNIQUE,
  stage TEXT NOT NULL DEFAULT 'new' CHECK(stage IN ('new','accepted','cooking','ready','delivering','completed','cancelled')),
  revision INTEGER NOT NULL DEFAULT 0,
  agreed_time TEXT NOT NULL DEFAULT '',
  cancellation_reason TEXT NOT NULL DEFAULT '',
  received_at INTEGER,
  paid_method TEXT CHECK(paid_method IN ('cash','revolut')),
  paid_at INTEGER,
  customer_chat TEXT,
  customer_notice TEXT NOT NULL DEFAULT 'not_connected',
  unpaid_reminded INTEGER NOT NULL DEFAULT 0,
  new_reminded INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bot_sessions (
  chat_id TEXT PRIMARY KEY,
  selected_date TEXT NOT NULL,
  pending_action TEXT,
  pending_order TEXT,
  pending_revision INTEGER,
  expires_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bot_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  target_chat TEXT NOT NULL,
  kind TEXT NOT NULL,
  stage TEXT NOT NULL,
  agreed_time TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  paid_method TEXT,
  delivered INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  retry_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS bot_events_pending ON bot_events(delivered,retry_at);
CREATE TRIGGER IF NOT EXISTS workflow_stage_event AFTER UPDATE OF stage ON order_workflow
WHEN OLD.stage <> NEW.stage AND NEW.customer_chat IS NOT NULL
BEGIN
  INSERT OR IGNORE INTO bot_events(id,order_id,target_chat,kind,stage,agreed_time,reason)
  VALUES(NEW.order_id || ':stage:' || NEW.revision,NEW.order_id,NEW.customer_chat,'stage',NEW.stage,NEW.agreed_time,NEW.cancellation_reason);
END;
CREATE TRIGGER IF NOT EXISTS workflow_payment_event AFTER UPDATE OF paid_method ON order_workflow
WHEN OLD.paid_method IS NULL AND NEW.paid_method IS NOT NULL AND NEW.customer_chat IS NOT NULL
BEGIN
  INSERT OR IGNORE INTO bot_events(id,order_id,target_chat,kind,stage,paid_method)
  VALUES(NEW.order_id || ':paid',NEW.order_id,NEW.customer_chat,'paid',NEW.stage,NEW.paid_method);
END;
