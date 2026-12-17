CREATE TABLE IF NOT EXISTS public.beta_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device TEXT NOT NULL,
  browser TEXT NOT NULL,
  ease_of_use SMALLINT NOT NULL CHECK (ease_of_use BETWEEN 1 AND 5),
  load_speed TEXT NOT NULL,
  features_tried TEXT[] NOT NULL DEFAULT '{}',
  broken_or_weird TEXT,
  suggested_sources TEXT,
  neutral_grouping_fair TEXT NOT NULL,
  would_install TEXT NOT NULL,
  other_feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_beta_feedback_created_at
  ON public.beta_feedback (created_at DESC);

ALTER TABLE public.beta_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit beta feedback" ON public.beta_feedback;
CREATE POLICY "Anyone can submit beta feedback" ON public.beta_feedback
  FOR INSERT TO anon, authenticated WITH CHECK (TRUE);

GRANT INSERT ON public.beta_feedback TO anon, authenticated;
GRANT ALL ON public.beta_feedback TO service_role;
