INSERT INTO public.sources (slug, name, feed_url, ingestion_type, is_official_gov, poll_interval_minutes) VALUES
  ('jis-yt', 'JIS (YouTube)', 'https://www.youtube.com/feeds/videos.xml?channel_id=UCT6cAZGuOgJlXrEoPv8jtEw', 'rss', TRUE, 15),
  ('tvj-yt', 'Television Jamaica (YouTube)', 'https://www.youtube.com/feeds/videos.xml?channel_id=UC1Ga-Hv1-dLz9zoAz81d9tA', 'rss', FALSE, 15),
  ('cvm-yt', 'CVM TV (YouTube)', 'https://www.youtube.com/feeds/videos.xml?channel_id=UCLozhxFWFDEUY-cxWDxE_6w', 'rss', FALSE, 15),
  ('nationwide-yt', 'Nationwide 90FM (YouTube)', 'https://www.youtube.com/feeds/videos.xml?channel_id=UCygHDbLCEQHH0gRtPYpbVnA', 'rss', FALSE, 15),
  ('gleaner-yt', 'Jamaica Gleaner (YouTube)', 'https://www.youtube.com/feeds/videos.xml?channel_id=UCV2EtSzQ09E656SR4zcRvSA', 'rss', FALSE, 15),
  ('observer-yt', 'Jamaica Observer (YouTube)', 'https://www.youtube.com/feeds/videos.xml?channel_id=UCeCv4yMwEj4axO4c_0Nr6ng', 'rss', FALSE, 15)
ON CONFLICT (slug) DO NOTHING;
