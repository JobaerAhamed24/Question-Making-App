-- Migration 0008: Sequential Serial Numbering, Bulk Import Support & Extended Question Types

-- 1. Ensure extended question metadata columns exist on public.questions
ALTER TABLE IF EXISTS public.questions
  ADD COLUMN IF NOT EXISTS serial_number INTEGER,
  ADD COLUMN IF NOT EXISTS domain TEXT NOT NULL DEFAULT 'academic',
  ADD COLUMN IF NOT EXISTS education_board TEXT,
  ADD COLUMN IF NOT EXISTS exam_year INTEGER,
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Backfill serial_number sequentially for any existing questions missing it
WITH numbered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) +
      COALESCE((SELECT MAX(q2.serial_number) FROM public.questions q2 WHERE q2.serial_number IS NOT NULL), 0) AS seq_no
  FROM public.questions
  WHERE serial_number IS NULL
)
UPDATE public.questions q
SET serial_number = numbered.seq_no
FROM numbered
WHERE q.id = numbered.id;

-- 3. Auto-assign sequential serial_number on insert when omitted
CREATE OR REPLACE FUNCTION public.assign_question_serial_number()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.serial_number IS NULL OR NEW.serial_number <= 0 THEN
    SELECT COALESCE(MAX(serial_number), 0) + 1
    INTO NEW.serial_number
    FROM public.questions;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_questions_assign_serial ON public.questions;
CREATE TRIGGER trg_questions_assign_serial
  BEFORE INSERT ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.assign_question_serial_number();

CREATE INDEX IF NOT EXISTS idx_questions_serial_number
  ON public.questions (serial_number DESC NULLS LAST, created_at DESC);

-- 4. Allow broad & matching question types in public.question_types
ALTER TABLE IF EXISTS public.question_types
  DROP CONSTRAINT IF EXISTS question_types_code_check;

ALTER TABLE IF EXISTS public.question_types
  ADD CONSTRAINT question_types_code_check CHECK (
    code IN ('mcq', 'cq', 'short', 'broad', 'fill_blank', 'true_false', 'matching', 'math', 'image_based')
  );

INSERT INTO public.question_types (id, code, name, name_bn, default_marks, is_active) VALUES
  ('qt-broad', 'broad', 'Broad Question', 'রচনামূলক / বড় প্রশ্ন', 8, TRUE),
  ('qt-matching', 'matching', 'Matching', 'মিলকরণ (Matching)', 5, TRUE)
ON CONFLICT (code) DO NOTHING;
