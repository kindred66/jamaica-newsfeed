-- One-time cleanup for already-cached rows affected before the worker fix
UPDATE public.story_clusters
SET
  neutral_headline = REPLACE(REPLACE(neutral_headline, 'Christians toys', 'Christmas toys'), 'Christians shopping', 'Christmas shopping'),
  neutral_summary = REPLACE(REPLACE(REPLACE(neutral_summary, 'Christians toys', 'Christmas toys'), 'Christians shopping', 'Christmas shopping'), 'Jamaica Fire Bridge', 'Jamaica Fire Brigade')
WHERE neutral_headline ILIKE '%Christians%'
   OR neutral_summary ILIKE '%Christians%'
   OR neutral_summary ILIKE '%Jamaica Fire Bridge%';

UPDATE public.articles
SET
  title = REPLACE(title, 'Christians toys', 'Christmas toys'),
  content_snippet = REPLACE(REPLACE(content_snippet, 'Christians shopping', 'Christmas shopping'), 'Jamaica Fire Bridge', 'Jamaica Fire Brigade')
WHERE title ILIKE '%Christians%'
   OR content_snippet ILIKE '%Christians%'
   OR content_snippet ILIKE '%Jamaica Fire Bridge%';

-- Clear exact-duplicate summaries where neutral_summary == neutral_headline
UPDATE public.story_clusters
SET neutral_summary = NULL
WHERE LOWER(TRIM(neutral_summary)) = LOWER(TRIM(neutral_headline));

-- Fix corrupted St. James / a.m. snippet
UPDATE public.story_clusters
SET neutral_summary = 'Small businesses in St. James are to benefit from the Christmas Market in Montego Bay, which will continue until 2:00 a.m. on January 1, 2027.'
WHERE id = '6c7b173c-f2c3-4157-ab4f-c47603ca374f';

-- Re-classify mislabeled cached clusters
UPDATE public.story_clusters
SET category = 'General', is_gov_program = FALSE
WHERE id IN ('878ccecc-a896-4c60-8107-25cfe243db51', '1b7907cd-fe8b-4c8b-86cd-bd102b1ba866');
