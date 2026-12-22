-- Results-lookup abuse guard: one-time nonces (anti-replay) + rate-limit events.
-- Both tables are self-maintaining (old rows are pruned opportunistically by the app).
-- Idempotent: safe to run more than once.

-- Single-use nonces. A nonce is inserted the first time it is submitted; a second
-- submit of the same nonce conflicts on the primary key => treated as a replay.
CREATE TABLE IF NOT EXISTS result_lookup_nonces (
  nonce      text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS result_lookup_nonces_created_at_idx
  ON result_lookup_nonces (created_at);

-- One row per lookup attempt, bucketed by session / registration number / IP.
-- Rate limits are computed by counting rows in a time window.
CREATE TABLE IF NOT EXISTS result_lookup_events (
  id         bigserial PRIMARY KEY,
  bucket     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS result_lookup_events_bucket_created_idx
  ON result_lookup_events (bucket, created_at);
