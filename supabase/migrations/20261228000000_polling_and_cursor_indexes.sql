-- Store content hash & HTTP status per source for reliable conditional/hash skipping
ALTER TABLE public.sources
  ADD COLUMN IF NOT EXISTS content_hash TEXT,
  ADD COLUMN IF NOT EXISTS last_status INT;

-- Composite index matching story_clusters ORDER BY (last_updated_at DESC, id DESC) for cursor pagination
CREATE INDEX IF NOT EXISTS idx_story_clusters_updated_id
  ON public.story_clusters (last_updated_at DESC, id DESC);

-- Tiered polling intervals:
-- High-priority dailies & video feeds (~15 min)
UPDATE public.sources
SET poll_interval_minutes = 15
WHERE slug IN (
  'observer', 'observer-ent', 'observer-yt',
  'gleaner-ent', 'gleaner-yt',
  'nationwide', 'nationwide-yt',
  'tvj', 'tvj-yt',
  'cvm', 'cvm-yt',
  'jcf', 'jcf-missing',
  'jamaica-star'
);

-- Lower-priority / slower-updating outlets & agencies (60-120 min)
UPDATE public.sources
SET poll_interval_minutes = 60
WHERE slug IN ('jis', 'jis-yt');

UPDATE public.sources
SET poll_interval_minutes = 120
WHERE slug = 'western-mirror'
   OR (is_official_gov = TRUE AND slug NOT IN ('jis', 'jis-yt', 'jcf', 'jcf-missing') AND poll_interval_minutes < 120);
