-- Poll JCF main feed every 15 minutes and add JCF Missing Persons HTML scraper source
UPDATE public.sources
SET poll_interval_minutes = 15
WHERE slug = 'jcf';

INSERT INTO public.sources (slug, name, feed_url, ingestion_type, is_official_gov, poll_interval_minutes)
VALUES (
  'jcf-missing',
  'JCF Missing Persons',
  'https://jcf.gov.jm/missing-persons/',
  'html_scrape',
  TRUE,
  30
)
ON CONFLICT (slug) DO NOTHING;
