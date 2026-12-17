ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS video_url TEXT;

ALTER TABLE public.story_clusters
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS has_video BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_clusters_has_video
  ON public.story_clusters(has_video, last_updated_at DESC);
