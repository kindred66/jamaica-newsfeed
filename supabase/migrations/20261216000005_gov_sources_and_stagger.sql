-- Add staggered polling columns so secondary gov agencies can be polled every 30-60 mins
-- while keeping core news + JIS at 15 mins within Cloudflare Workers free-tier limits.
ALTER TABLE public.sources
  ADD COLUMN IF NOT EXISTS poll_interval_minutes INT NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS last_polled_at TIMESTAMPTZ;

-- Seed 31 Jamaican government ministries, departments & statutory agencies (is_official_gov = true).
INSERT INTO public.sources (slug, name, feed_url, ingestion_type, is_official_gov, poll_interval_minutes) VALUES
  -- Core Ministries
  ('opm', 'Office of the Prime Minister (OPM)', 'https://opm.gov.jm/feed/', 'rss', TRUE, 30),
  ('mofps', 'Ministry of Finance & the Public Service (MOFPS)', 'https://www.mof.gov.jm/feed/', 'rss', TRUE, 30),
  ('mot', 'Ministry of Tourism (MOT)', 'https://www.mot.gov.jm/news-releases', 'html_scrape', TRUE, 60),
  ('mohw', 'Ministry of Health & Wellness (MOHW)', 'https://www.moh.gov.jm/feed/', 'rss', TRUE, 30),
  ('moey', 'Ministry of Education, Skills, Youth & Information (MOEY)', 'https://moey.gov.jm/feed/', 'rss', TRUE, 30),
  ('mns', 'Ministry of National Security (MNS)', 'https://www.mns.gov.jm/', 'html_scrape', TRUE, 60),
  ('moj', 'Ministry of Justice (MOJ)', 'https://moj.gov.jm/', 'html_scrape', TRUE, 60),
  ('mfaft', 'Ministry of Foreign Affairs & Foreign Trade (MFAFT)', 'https://mfaft.gov.jm/', 'html_scrape', TRUE, 60),
  ('moa', 'Ministry of Agriculture, Fisheries & Mining (MOA)', 'https://www.moa.gov.jm/', 'html_scrape', TRUE, 60),
  ('megjc', 'Ministry of Economic Growth & Job Creation (MEGJC)', 'https://megjc.gov.jm/', 'html_scrape', TRUE, 60),
  ('msett', 'Ministry of Science, Energy, Telecommunications & Transport (MSETT)', 'https://msett.gov.jm/', 'html_scrape', TRUE, 60),
  ('miic', 'Ministry of Industry, Investment & Commerce (MIIC)', 'https://www.miic.gov.jm/feed/', 'rss', TRUE, 60),
  ('mlss', 'Ministry of Labour & Social Security (MLSS)', 'https://www.mlss.gov.jm/', 'html_scrape', TRUE, 60),
  ('mlgcd', 'Ministry of Local Government & Community Development', 'https://www.localgovjamaica.gov.jm/feed/', 'rss', TRUE, 60),
  ('mlca', 'Ministry of Legal & Constitutional Affairs (MLCA)', 'https://mlca.gov.jm/', 'html_scrape', TRUE, 60),

  -- Statutory Bodies, Utilities & Public Agencies
  ('taj', 'Tax Administration Jamaica (TAJ)', 'https://www.jamaicatax.gov.jm/', 'html_scrape', TRUE, 60),
  ('nht', 'National Housing Trust (NHT)', 'https://www.nht.gov.jm/', 'html_scrape', TRUE, 60),
  ('boj', 'Bank of Jamaica (BOJ)', 'https://boj.org.jm/feed/', 'rss', TRUE, 60),
  ('jca', 'Jamaica Customs Agency (JCA)', 'https://www.jacustoms.gov.jm/', 'html_scrape', TRUE, 60),
  ('nwc', 'National Water Commission (NWC)', 'https://www.nwcjamaica.com/', 'html_scrape', TRUE, 30),
  ('nwa', 'National Works Agency (NWA)', 'https://www.nwa.gov.jm/feed/', 'rss', TRUE, 30),
  ('odpem', 'ODPEM (Disaster Preparedness)', 'https://www.odpem.org.jm/', 'html_scrape', TRUE, 30),
  ('metservice', 'Meteorological Service Jamaica', 'https://metservice.gov.jm/feed/', 'rss', TRUE, 30),
  ('jcf', 'Jamaica Constabulary Force (JCF)', 'https://jcf.gov.jm/feed/', 'rss', TRUE, 30),
  ('jtb', 'Jamaica Tourist Board (JTB)', 'https://www.jtbonline.org/feed/', 'rss', TRUE, 60),
  ('nla', 'National Land Agency (NLA)', 'https://www.nla.gov.jm/', 'html_scrape', TRUE, 60),
  ('slb', 'Students'' Loan Bureau (SLB)', 'https://www.slbja.com/', 'html_scrape', TRUE, 60),
  ('heart-nsta', 'HEART/NSTA Trust', 'https://www.heart-nsta.org/feed/', 'rss', TRUE, 60),
  ('nhf', 'National Health Fund (NHF)', 'https://www.nhf.org.jm/', 'html_scrape', TRUE, 60),
  ('localauthorities', 'Local Authorities of Jamaica', 'https://localauthorities.gov.jm/rss-feeds', 'html_scrape', TRUE, 60),
  ('govjm', 'GOV.JM Portal News', 'https://www.gov.jm/government', 'html_scrape', TRUE, 60)
ON CONFLICT (slug) DO NOTHING;
