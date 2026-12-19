-- Add Jamaica Observer Entertainment RSS source
INSERT INTO public.sources (slug, name, feed_url, ingestion_type, is_official_gov, poll_interval_minutes)
VALUES
  ('observer-ent', 'Jamaica Observer', 'https://www.jamaicaobserver.com/category/entertainment/feed/', 'rss', FALSE, 15)
ON CONFLICT (slug) DO NOTHING;
