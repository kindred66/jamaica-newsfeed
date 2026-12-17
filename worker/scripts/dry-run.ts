import { parseFeed } from '../src/fetchers/rss';
import { normalizeItems } from '../src/ingest';

const FEEDS = [
  { id: '1', slug: 'nationwide', feed_url: 'https://nationwideradiojm.com/feed/', is_official_gov: false },
  { id: '2', slug: 'observer', feed_url: 'https://www.jamaicaobserver.com/feed/', is_official_gov: false },
  { id: '3', slug: 'western-mirror', feed_url: 'https://westernmirror.com/feed/', is_official_gov: false },
];

async function main() {
  for (const f of FEEDS) {
    const res = await fetch(f.feed_url, { headers: { 'User-Agent': 'JamaicaNewsfeedBot/1.0' } });
    console.log(f.slug, res.status);
    if (!res.ok) continue;
    const raw = parseFeed(await res.text());
    const norm = await normalizeItems(f, raw, 5);
    console.log(`  parsed=${raw.length}, sample=`, norm.slice(0, 2).map((c) => ({ title: c.title, cat: c.category, parish: c.parish })));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
