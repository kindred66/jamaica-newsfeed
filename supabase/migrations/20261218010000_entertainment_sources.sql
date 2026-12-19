-- Add Jamaica Star and Jamaica Gleaner Entertainment RSS sources (polled every 30 minutes)
INSERT INTO public.sources (slug, name, feed_url, ingestion_type, is_official_gov, poll_interval_minutes)
VALUES
  ('jamaica-star', 'Jamaica Star', 'https://jamaica-star.com/rss.xml', 'rss', FALSE, 30),
  ('gleaner-ent', 'Jamaica Gleaner', 'https://jamaica-gleaner.com/feed/ent.xml', 'rss', FALSE, 30)
ON CONFLICT (slug) DO NOTHING;
