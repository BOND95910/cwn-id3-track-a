-- CoolerCheck schema · DESIGN §2 (ER) · §4 (state) · §6 (Outbox/Dispatcher)
-- รันซ้ำได้ (idempotent): CREATE ... IF NOT EXISTS / CREATE OR REPLACE
SET TIME ZONE 'Asia/Bangkok';

CREATE TABLE IF NOT EXISTS units (
  code text PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id            serial PRIMARY KEY,
  username      text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('staff','reviewer','admin')),
  unit_code     text REFERENCES units(code)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS batches (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_code    text NOT NULL REFERENCES units(code),
  submitted_by integer NOT NULL REFERENCES users(id),
  urgent       boolean NOT NULL DEFAULT false,
  item_count   integer NOT NULL CHECK (item_count >= 1),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS items_enqueue_order_seq;

CREATE TABLE IF NOT EXISTS items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id          uuid NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  unit_code         text NOT NULL REFERENCES units(code),
  submit_date       date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Bangkok')::date),
  original_filename text NOT NULL,
  size_bytes        bigint NOT NULL CHECK (size_bytes >= 1),
  storage_path      text NOT NULL,
  urgent            boolean NOT NULL DEFAULT false,
  enqueue_order     bigint NOT NULL UNIQUE DEFAULT nextval('items_enqueue_order_seq'),
  status            text NOT NULL DEFAULT 'QUEUED'
                    CHECK (status IN ('QUEUED','PROCESSING','OK','WARN','ALERT','INVALID','ERROR')),
  original_status   text
                    CHECK (original_status IS NULL OR original_status IN ('OK','WARN','ALERT','INVALID','ERROR')),
  seq               integer,
  attempts          integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  cnt_cola          integer,
  cnt_fanta         integer,
  cnt_sprite        integer,
  raw               jsonb,
  x_upstream        text,
  x_request_id      text,
  last_error        text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  picked_at         timestamptz,
  finished_at       timestamptz
);
ALTER SEQUENCE items_enqueue_order_seq OWNED BY items.enqueue_order;

CREATE INDEX IF NOT EXISTS items_outbox_idx ON items (urgent DESC, enqueue_order) WHERE status = 'QUEUED';
CREATE INDEX IF NOT EXISTS items_unit_date_idx ON items (unit_code, submit_date, status);
CREATE INDEX IF NOT EXISTS items_created_idx ON items (created_at DESC, enqueue_order DESC);
CREATE INDEX IF NOT EXISTS items_pending_idx ON items (urgent, status) WHERE status IN ('QUEUED','PROCESSING');
CREATE INDEX IF NOT EXISTS items_batch_idx ON items (batch_id);

-- original_status เขียนครั้งเดียว: เมื่อมีค่าแล้วห้ามแก้เป็นค่าอื่นหรือล้างเป็น NULL
CREATE OR REPLACE FUNCTION items_original_status_once() RETURNS trigger AS $$
BEGIN
  IF OLD.original_status IS NOT NULL AND NEW.original_status IS DISTINCT FROM OLD.original_status THEN
    RAISE EXCEPTION 'items.original_status is write-once';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS items_original_status_once_trg ON items;
CREATE TRIGGER items_original_status_once_trg BEFORE UPDATE ON items
  FOR EACH ROW EXECUTE FUNCTION items_original_status_once();

CREATE TABLE IF NOT EXISTS overrides (
  id            bigserial PRIMARY KEY,
  item_id       uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  edited_by     integer NOT NULL REFERENCES users(id),
  status_before text NOT NULL CHECK (status_before IN ('OK','WARN','ALERT','INVALID')),
  status_after  text NOT NULL CHECK (status_after IN ('OK','WARN','ALERT','INVALID')),
  reason        text,
  edited_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS overrides_item_idx ON overrides (item_id, edited_at);

-- overrides เพิ่มอย่างเดียว: ห้าม UPDATE (ลบได้เฉพาะ TRUNCATE ของ test reset)
CREATE OR REPLACE FUNCTION overrides_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'overrides is append-only';
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS overrides_append_only_trg ON overrides;
CREATE TRIGGER overrides_append_only_trg BEFORE UPDATE ON overrides
  FOR EACH ROW EXECUTE FUNCTION overrides_append_only();

CREATE TABLE IF NOT EXISTS dispatcher_state (
  id                 integer PRIMARY KEY CHECK (id = 1),
  paused             boolean NOT NULL DEFAULT false,
  consecutive_urgent integer NOT NULL DEFAULT 0,
  next_seq           integer NOT NULL DEFAULT 0
);
INSERT INTO dispatcher_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS upstream_stats (
  upstream         text PRIMARY KEY,
  response_count   integer NOT NULL DEFAULT 0,
  last_response_at timestamptz,
  last_ok_at       timestamptz,
  last_fail_at     timestamptz
);
