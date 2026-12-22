-- CMS-managed Programmes + Academic Years for the result-page dropdowns.
-- Mirrors the schema Payload's push generates for the `programmes` and
-- `academic-years` collections. Idempotent; also seeds the current CEMS values
-- (CEMS doc §7) so the dropdowns work immediately.

-- ─── Enum ───────────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_programmes_level') THEN
    CREATE TYPE enum_programmes_level AS ENUM ('UG', 'PG');
  END IF;
END $$;

-- ─── programmes ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS programmes (
  id           serial PRIMARY KEY,
  name         varchar NOT NULL,
  program_code varchar,
  program_id   numeric NOT NULL,
  level        enum_programmes_level NOT NULL DEFAULT 'UG',
  semesters    numeric NOT NULL DEFAULT 6,
  sort_order   numeric DEFAULT 0,
  enabled      boolean DEFAULT true,
  updated_at   timestamp(3) with time zone NOT NULL DEFAULT now(),
  created_at   timestamp(3) with time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS programmes_program_id_idx ON programmes (program_id);
CREATE INDEX IF NOT EXISTS programmes_updated_at_idx ON programmes (updated_at);
CREATE INDEX IF NOT EXISTS programmes_created_at_idx ON programmes (created_at);

-- ─── academic_years ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS academic_years (
  id               serial PRIMARY KEY,
  label            varchar NOT NULL,
  academic_year_id numeric NOT NULL,
  current          boolean DEFAULT false,
  sort_order       numeric DEFAULT 0,
  enabled          boolean DEFAULT true,
  updated_at       timestamp(3) with time zone NOT NULL DEFAULT now(),
  created_at       timestamp(3) with time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS academic_years_academic_year_id_idx ON academic_years (academic_year_id);
CREATE INDEX IF NOT EXISTS academic_years_updated_at_idx ON academic_years (updated_at);
CREATE INDEX IF NOT EXISTS academic_years_created_at_idx ON academic_years (created_at);

-- ─── Seed (CEMS doc §7). ON CONFLICT keeps re-runs safe and never overwrites edits ──
INSERT INTO programmes (name, program_code, program_id, level, semesters, sort_order) VALUES
  ('B.A English',                        'EN',  1,  'UG', 6, 1),
  ('B.B.A',                              'BA',  2,  'UG', 6, 2),
  ('B.C.A',                              'CA',  3,  'UG', 6, 3),
  ('B.Com',                              'CO',  4,  'UG', 6, 4),
  ('B.Com (Corporate Secretaryship)',    'CR',  5,  'UG', 6, 5),
  ('B.Sc Computer Science',              'CS',  6,  'UG', 6, 6),
  ('B.Sc Information Technology',        'CT',  7,  'UG', 6, 7),
  ('B.Sc Mathematics',                   'MA',  8,  'UG', 6, 8),
  ('B.Sc Physics',                       'PH',  9,  'UG', 6, 9),
  ('B.Com (Professional Accounting)',    'PA',  14, 'UG', 6, 10),
  ('M.A English',                        'PEN', 10, 'PG', 4, 11),
  ('M.Com',                              'PCO', 11, 'PG', 4, 12),
  ('M.Sc Computer Science',              'PCS', 12, 'PG', 4, 13),
  ('M.Sc Mathematics',                   'PMA', 13, 'PG', 4, 14)
ON CONFLICT (program_id) DO NOTHING;

INSERT INTO academic_years (label, academic_year_id, current, sort_order) VALUES
  ('2026-27', 4, true,  1),
  ('2025-26', 3, false, 2)
ON CONFLICT (academic_year_id) DO NOTHING;

-- ─── Shared document-lock rel columns ───────────────────────────────────────
ALTER TABLE payload_locked_documents_rels ADD COLUMN IF NOT EXISTS programmes_id integer;
ALTER TABLE payload_locked_documents_rels ADD COLUMN IF NOT EXISTS academic_years_id integer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payload_locked_documents_rels_programmes_fk') THEN
    ALTER TABLE payload_locked_documents_rels ADD CONSTRAINT payload_locked_documents_rels_programmes_fk
      FOREIGN KEY (programmes_id) REFERENCES programmes(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payload_locked_documents_rels_academic_years_fk') THEN
    ALTER TABLE payload_locked_documents_rels ADD CONSTRAINT payload_locked_documents_rels_academic_years_fk
      FOREIGN KEY (academic_years_id) REFERENCES academic_years(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS payload_locked_documents_rels_programmes_id_idx
  ON payload_locked_documents_rels (programmes_id);
CREATE INDEX IF NOT EXISTS payload_locked_documents_rels_academic_years_id_idx
  ON payload_locked_documents_rels (academic_years_id);
