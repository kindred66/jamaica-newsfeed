CREATE TABLE IF NOT EXISTS public.user_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('dead_link', 'suggest_source')),
  url TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.user_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit feedback" ON public.user_feedback
  FOR INSERT TO anon, authenticated WITH CHECK (TRUE);

GRANT INSERT ON public.user_feedback TO anon, authenticated;
GRANT ALL ON public.user_feedback TO service_role;
