-- Jamaica Newsfeed: initial schema
-- Extensions live in the `extensions` schema (Supabase best practice).
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
CREATE TABLE public.sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  feed_url TEXT NOT NULL,
  ingestion_type TEXT NOT NULL CHECK (ingestion_type IN ('rss', 'wp_json', 'html_scrape')),
  is_official_gov BOOLEAN DEFAULT FALSE,
  etag TEXT,
  last_modified TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.story_clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  neutral_headline TEXT NOT NULL,
  neutral_summary TEXT,
  category TEXT NOT NULL DEFAULT 'General',
  parish_region TEXT,
  is_gov_program BOOLEAN DEFAULT FALSE,
  source_count INT DEFAULT 1,
  last_updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES public.sources(id) ON DELETE CASCADE,
  cluster_id UUID REFERENCES public.story_clusters(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  canonical_url TEXT UNIQUE NOT NULL,
  url_hash TEXT UNIQUE NOT NULL,
  content_snippet TEXT,
  category TEXT DEFAULT 'General',
  published_at TIMESTAMPTZ NOT NULL,
  embedding extensions.vector(768),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES public.sources(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  items_found INT DEFAULT 0,
  items_inserted INT DEFAULT 0,
  error_message TEXT,
  ran_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.ad_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_name TEXT NOT NULL CHECK (slot_name IN ('feed_native', 'top_banner', 'gov_tab_sponsor', 'sticky_bottom')),
  ad_type TEXT NOT NULL CHECK (ad_type IN ('direct_sponsor', 'network_script')),
  sponsor_name TEXT,
  headline TEXT,
  cta_label TEXT DEFAULT 'Learn More',
  image_url TEXT,
  target_url TEXT,
  is_active BOOLEAN DEFAULT FALSE,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  impressions INT DEFAULT 0,
  clicks INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Web Push subscriptions (written only by the Next.js server using the service role).
CREATE TABLE public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  topics TEXT[] NOT NULL DEFAULT ARRAY['breaking', 'gov'],
  user_agent TEXT,
  last_success_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_articles_published ON public.articles(published_at DESC);
CREATE INDEX idx_clusters_updated ON public.story_clusters(last_updated_at DESC);
CREATE INDEX idx_active_ads ON public.ad_placements(slot_name, is_active);

CREATE INDEX idx_articles_cluster ON public.articles(cluster_id);
CREATE INDEX idx_articles_source ON public.articles(source_id);
CREATE INDEX idx_articles_created ON public.articles(created_at DESC);
CREATE INDEX idx_articles_embedding ON public.articles
  USING hnsw (embedding extensions.vector_cosine_ops);
CREATE INDEX idx_clusters_gov ON public.story_clusters(is_gov_program, last_updated_at DESC);
CREATE INDEX idx_clusters_category ON public.story_clusters(category, last_updated_at DESC);
CREATE INDEX idx_clusters_headline_trgm ON public.story_clusters
  USING gin (neutral_headline extensions.gin_trgm_ops);
CREATE INDEX idx_sync_runs_source ON public.sync_runs(source_id, ran_at DESC);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Service role (worker + Next.js server routes) bypasses RLS.
-- Anonymous visitors get read-only access to public news data and live ads.
-- ---------------------------------------------------------------------------
ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read active sources" ON public.sources
  FOR SELECT TO anon, authenticated USING (is_active = TRUE);

CREATE POLICY "Public can read story clusters" ON public.story_clusters
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "Public can read articles" ON public.articles
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "Public can read live ads" ON public.ad_placements
  FOR SELECT TO anon, authenticated USING (
    is_active = TRUE
    AND (starts_at IS NULL OR starts_at <= NOW())
    AND (ends_at IS NULL OR ends_at > NOW())
  );
-- sync_runs and push_subscriptions: no anon policies (service role only).

GRANT SELECT ON public.sources, public.story_clusters, public.articles, public.ad_placements
  TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
-- Anonymous click counter for live direct-sponsor ads.
CREATE OR REPLACE FUNCTION public.increment_ad_click(ad_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.ad_placements
     SET clicks = clicks + 1
   WHERE id = ad_id
     AND is_active = TRUE
     AND ad_type = 'direct_sponsor'
     AND (starts_at IS NULL OR starts_at <= NOW())
     AND (ends_at IS NULL OR ends_at > NOW());
$$;

-- Anonymous impression counter for live ads.
CREATE OR REPLACE FUNCTION public.increment_ad_impression(ad_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.ad_placements
     SET impressions = impressions + 1
   WHERE id = ad_id
     AND is_active = TRUE
     AND (starts_at IS NULL OR starts_at <= NOW())
     AND (ends_at IS NULL OR ends_at > NOW());
$$;

REVOKE EXECUTE ON FUNCTION public.increment_ad_click(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_ad_impression(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_ad_click(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.increment_ad_impression(UUID) TO anon, authenticated, service_role;

-- Batch nearest-cluster lookup by embedding (used optionally by the worker).
-- query_embeddings: JSON array of 768-float arrays. Returns 0-based index of each
-- query embedding with its closest recent cluster above min_similarity.
CREATE OR REPLACE FUNCTION public.match_clusters_by_embedding(
  query_embeddings JSONB,
  since TIMESTAMPTZ,
  min_similarity FLOAT DEFAULT 0.86
)
RETURNS TABLE (idx INT, cluster_id UUID, similarity FLOAT)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (q.ord - 1)::INT AS idx, best.cluster_id, best.similarity
  FROM jsonb_array_elements_text(query_embeddings) WITH ORDINALITY AS q(emb, ord)
  CROSS JOIN LATERAL (
    SELECT a.cluster_id,
           1 - (a.embedding OPERATOR(extensions.<=>) q.emb::extensions.vector) AS similarity
    FROM public.articles a
    WHERE a.embedding IS NOT NULL
      AND a.cluster_id IS NOT NULL
      AND a.created_at >= since
    ORDER BY a.embedding OPERATOR(extensions.<=>) q.emb::extensions.vector
    LIMIT 1
  ) best
  WHERE best.similarity >= min_similarity;
$$;

REVOKE EXECUTE ON FUNCTION public.match_clusters_by_embedding(JSONB, TIMESTAMPTZ, FLOAT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_clusters_by_embedding(JSONB, TIMESTAMPTZ, FLOAT) TO service_role;

-- ---------------------------------------------------------------------------
-- Seed: non-paywalled Jamaican sources (the Gleaner is intentionally excluded).
-- ---------------------------------------------------------------------------
INSERT INTO public.sources (slug, name, feed_url, ingestion_type, is_official_gov) VALUES
  ('jis', 'Jamaica Information Service (JIS)', 'https://jis.gov.jm/feed/', 'rss', TRUE),
  ('nationwide', 'Nationwide 90FM', 'https://nationwideradiojm.com/feed/', 'rss', FALSE),
  ('cvm', 'CVM TV', 'https://cvmtv.com/feed/', 'rss', FALSE),
  ('tvj', 'Television Jamaica (TVJ)', 'https://www.televisionjamaica.com', 'html_scrape', FALSE),
  ('observer', 'Jamaica Observer', 'https://www.jamaicaobserver.com/feed/', 'rss', FALSE),
  ('western-mirror', 'Western Mirror', 'https://westernmirror.com/feed/', 'rss', FALSE);
