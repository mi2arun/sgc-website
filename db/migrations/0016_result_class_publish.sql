-- Publish gate for result classes.
-- A class's results stay hidden on the public site until `published = true`
-- (and, if a window is set, until now is within [publish_from, publish_until]).
-- Idempotent: safe to re-run.

ALTER TABLE result_classes ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT false;
ALTER TABLE result_classes ADD COLUMN IF NOT EXISTS publish_from timestamptz;
ALTER TABLE result_classes ADD COLUMN IF NOT EXISTS publish_until timestamptz;
