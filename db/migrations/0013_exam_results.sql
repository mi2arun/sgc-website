-- Results feature: CEMS-synced exam results + the class sync registry.
-- Mirrors the schema Payload's dev "push" generates for the `exam-results` and
-- `result-classes` collections, made idempotent for the prod migrate runner.
-- Includes the shared payload_locked_documents_rels columns Payload adds per
-- collection (see 0006 for why that table must be updated too).

-- ─── Enums ──────────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_exam_results_result_type') THEN
    CREATE TYPE enum_exam_results_result_type AS ENUM ('semester', 'supplementary');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_exam_results_overall_result') THEN
    CREATE TYPE enum_exam_results_overall_result AS ENUM ('Pass', 'Fail');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_exam_results_source') THEN
    CREATE TYPE enum_exam_results_source AS ENUM ('snapshot', 'delta');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_exam_results_subjects_result') THEN
    CREATE TYPE enum_exam_results_subjects_result AS ENUM ('Pass', 'Fail');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_result_classes_program') THEN
    CREATE TYPE enum_result_classes_program AS ENUM
      ('1','2','3','4','5','6','7','8','9','10','11','12','13','14');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_result_classes_semester_number') THEN
    CREATE TYPE enum_result_classes_semester_number AS ENUM ('1','2','3','4','5','6','7','8');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_result_classes_academic_year_id') THEN
    CREATE TYPE enum_result_classes_academic_year_id AS ENUM ('3','4');
  END IF;
END $$;

-- ─── exam_results (main) ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS exam_results (
  id                   serial PRIMARY KEY,
  registration_number  varchar NOT NULL,
  full_name            varchar,
  father_name          varchar,
  date_of_birth        varchar,
  year_of_admission    varchar,
  program_id           numeric NOT NULL,
  program_code         varchar,
  program_name         varchar,
  semester_number      numeric NOT NULL,
  semester_roman       varchar,
  academic_year        varchar,
  academic_year_id     numeric NOT NULL,
  result_type          enum_exam_results_result_type NOT NULL DEFAULT 'semester',
  total_marks          numeric,
  total_max            numeric,
  overall_result       enum_exam_results_overall_result,
  revised              boolean DEFAULT false,
  revised_at           timestamp(3) with time zone,
  snapshot_taken_at    varchar,
  last_synced_at       timestamp(3) with time zone,
  source               enum_exam_results_source,
  updated_at           timestamp(3) with time zone NOT NULL DEFAULT now(),
  created_at           timestamp(3) with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exam_results_subjects (
  _order        integer NOT NULL,
  _parent_id    integer NOT NULL,
  id            varchar PRIMARY KEY,
  course_code   varchar,
  subject_name  varchar,
  credits       numeric,
  max_marks     numeric,
  marks_secured numeric,
  result        enum_exam_results_subjects_result
);

CREATE TABLE IF NOT EXISTS exam_results_changed_courses (
  _order      integer NOT NULL,
  _parent_id  integer NOT NULL,
  id          varchar PRIMARY KEY,
  course_code varchar
);

-- ─── result_classes (main) ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS result_classes (
  id               serial PRIMARY KEY,
  label            varchar,
  program          enum_result_classes_program NOT NULL,
  semester_number  enum_result_classes_semester_number NOT NULL,
  academic_year_id enum_result_classes_academic_year_id NOT NULL,
  enabled          boolean DEFAULT true,
  cursor           varchar,
  student_count    numeric,
  last_status      varchar,
  last_synced_at   timestamp(3) with time zone,
  updated_at       timestamp(3) with time zone NOT NULL DEFAULT now(),
  created_at       timestamp(3) with time zone NOT NULL DEFAULT now()
);

-- ─── Foreign keys (array child → parent) ────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exam_results_subjects_parent_id_fk') THEN
    ALTER TABLE exam_results_subjects ADD CONSTRAINT exam_results_subjects_parent_id_fk
      FOREIGN KEY (_parent_id) REFERENCES exam_results(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exam_results_changed_courses_parent_id_fk') THEN
    ALTER TABLE exam_results_changed_courses ADD CONSTRAINT exam_results_changed_courses_parent_id_fk
      FOREIGN KEY (_parent_id) REFERENCES exam_results(id) ON DELETE CASCADE;
  END IF;
END $$;

-- ─── Indexes ────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS exam_results_registration_number_idx ON exam_results (registration_number);
CREATE INDEX IF NOT EXISTS exam_results_date_of_birth_idx ON exam_results (date_of_birth);
CREATE INDEX IF NOT EXISTS exam_results_program_id_idx ON exam_results (program_id);
CREATE INDEX IF NOT EXISTS exam_results_semester_number_idx ON exam_results (semester_number);
CREATE INDEX IF NOT EXISTS exam_results_academic_year_id_idx ON exam_results (academic_year_id);
CREATE INDEX IF NOT EXISTS exam_results_result_type_idx ON exam_results (result_type);
CREATE INDEX IF NOT EXISTS exam_results_revised_idx ON exam_results (revised);
CREATE INDEX IF NOT EXISTS exam_results_updated_at_idx ON exam_results (updated_at);
CREATE INDEX IF NOT EXISTS exam_results_created_at_idx ON exam_results (created_at);
-- Composite index for the student lookup (regNo + DOB + class).
CREATE INDEX IF NOT EXISTS exam_results_lookup_idx
  ON exam_results (registration_number, date_of_birth, program_id, semester_number, academic_year_id, result_type);

CREATE INDEX IF NOT EXISTS exam_results_subjects_order_idx ON exam_results_subjects (_order);
CREATE INDEX IF NOT EXISTS exam_results_subjects_parent_id_idx ON exam_results_subjects (_parent_id);
CREATE INDEX IF NOT EXISTS exam_results_changed_courses_order_idx ON exam_results_changed_courses (_order);
CREATE INDEX IF NOT EXISTS exam_results_changed_courses_parent_id_idx ON exam_results_changed_courses (_parent_id);

CREATE INDEX IF NOT EXISTS result_classes_updated_at_idx ON result_classes (updated_at);
CREATE INDEX IF NOT EXISTS result_classes_created_at_idx ON result_classes (created_at);

-- ─── Shared document-lock rel columns (one per collection) ──────────────────
ALTER TABLE payload_locked_documents_rels ADD COLUMN IF NOT EXISTS exam_results_id integer;
ALTER TABLE payload_locked_documents_rels ADD COLUMN IF NOT EXISTS result_classes_id integer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payload_locked_documents_rels_exam_results_fk') THEN
    ALTER TABLE payload_locked_documents_rels ADD CONSTRAINT payload_locked_documents_rels_exam_results_fk
      FOREIGN KEY (exam_results_id) REFERENCES exam_results(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payload_locked_documents_rels_result_classes_fk') THEN
    ALTER TABLE payload_locked_documents_rels ADD CONSTRAINT payload_locked_documents_rels_result_classes_fk
      FOREIGN KEY (result_classes_id) REFERENCES result_classes(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS payload_locked_documents_rels_exam_results_id_idx
  ON payload_locked_documents_rels (exam_results_id);
CREATE INDEX IF NOT EXISTS payload_locked_documents_rels_result_classes_id_idx
  ON payload_locked_documents_rels (result_classes_id);
