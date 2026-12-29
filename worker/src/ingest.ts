import type { Candidate, FetchOutcome, RawItem, SourceRow } from './types';
import { conditionalFetch, looksLikeHtmlDocument } from './fetchers/http';
import { parseFeed } from './fetchers/rss';
import { parseWpPosts, wpPostsUrl } from './fetchers/wpjson';
import { scrapeHtml } from './fetchers/html';
import {
  BROWSER_USER_AGENT,
  extractYouTubeChannelId,
  fetchYouTubeVideosFallback,
} from './fetchers/youtube';
import { canonicalizeUrl, hashUrl } from './lib/url';
import { normalizeImageUrl, normalizeVideoUrl } from './lib/image';
import { normalizeToJamaica, parseFeedDate } from './lib/time';
import { cleanSnippet, cleanTitle, isJunkHeadline, isPromotionalVideo } from './lib/text';
import { classifyArticle, isLocalEntertainment } from './lib/classify';

/** Fetch a source using conditional HTTP and return raw items (with RSS/HTML fallback for gov sites). */
export async function fetchSource(source: SourceRow): Promise<FetchOutcome> {
  const timeoutMs = (source.poll_interval_minutes ?? 15) > 15 ? 10_000 : 15_000;

  switch (source.ingestion_type) {
    case 'rss': {
      const ytChannelId = isVideoOnlySource(source) ? extractYouTubeChannelId(source.feed_url) : null;
      if (ytChannelId) {
        try {
          const res = await conditionalFetch(
            source.feed_url,
            source,
            'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1',
            timeoutMs,
            BROWSER_USER_AGENT,
          );
          if (res.notModified) {
            return {
              kind: 'not_modified',
              etag: res.etag,
              lastModified: res.lastModified,
              contentHash: res.contentHash,
              status: res.status,
            };
          }
          const items = parseFeed(res.body);
          if (items.length > 0) {
            return {
              kind: 'ok',
              items,
              etag: res.etag,
              lastModified: res.lastModified,
              contentHash: res.contentHash,
              status: res.status,
            };
          }
        } catch {
          // Fall back directly to YouTube /videos ytInitialData to stay within Worker subrequest budget
        }
        const fallbackItems = await fetchYouTubeVideosFallback(ytChannelId, timeoutMs);
        if (fallbackItems.length === 0) throw new Error(`YouTube RSS & /videos fallback returned 0 videos for ${ytChannelId}`);
        return { kind: 'ok', items: fallbackItems, etag: null, lastModified: null, contentHash: null, status: 200 };
      }

      const res = await conditionalFetch(
        source.feed_url,
        source,
        'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1',
        timeoutMs,
      );
      if (res.notModified) {
        return {
          kind: 'not_modified',
          etag: res.etag,
          lastModified: res.lastModified,
          contentHash: res.contentHash,
          status: res.status,
        };
      }
      if (looksLikeHtmlDocument(res.body) && source.is_official_gov) {
        const items = await scrapeHtml(res.body, res.finalUrl, {
          allowShortTitles: source.slug === 'jcf-missing' || source.slug === 'odpem' || source.slug === 'odpem-weather',
        });
        if (items.length === 0) throw new Error('RSS URL returned HTML and scrape found no headline links');
        return { kind: 'ok', items, etag: res.etag, lastModified: res.lastModified, contentHash: res.contentHash, status: res.status, fromHtmlScrape: true };
      }
      return { kind: 'ok', items: parseFeed(res.body), etag: res.etag, lastModified: res.lastModified, contentHash: res.contentHash, status: res.status };
    }
    case 'wp_json': {
      const res = await conditionalFetch(wpPostsUrl(source.feed_url), source, 'application/json', timeoutMs);
      if (res.notModified) {
        return { kind: 'not_modified', etag: res.etag, lastModified: res.lastModified, contentHash: res.contentHash, status: res.status };
      }
      return { kind: 'ok', items: parseWpPosts(res.body), etag: res.etag, lastModified: res.lastModified, contentHash: res.contentHash, status: res.status };
    }
    case 'html_scrape': {
      const res = await conditionalFetch(source.feed_url, source, 'text/html,application/xhtml+xml,application/xml;q=0.9', timeoutMs);
      if (res.notModified) {
        return { kind: 'not_modified', etag: res.etag, lastModified: res.lastModified, contentHash: res.contentHash, status: res.status };
      }
      if (!looksLikeHtmlDocument(res.body) && /<(?:rss|feed|rdf:RDF)\b/i.test(res.body)) {
        return { kind: 'ok', items: parseFeed(res.body), etag: res.etag, lastModified: res.lastModified, contentHash: res.contentHash, status: res.status };
      }
      const items = await scrapeHtml(res.body, res.finalUrl, {
        allowShortTitles: source.slug === 'jcf-missing' || source.slug === 'odpem' || source.slug === 'odpem-weather',
      });
      if (items.length === 0) throw new Error('HTML scrape found no headline links (page layout may have changed)');
      return { kind: 'ok', items, etag: res.etag, lastModified: res.lastModified, contentHash: res.contentHash, status: res.status, fromHtmlScrape: true };
    }
    default:
      throw new Error(`Unsupported ingestion_type: ${String(source.ingestion_type)}`);
  }
}

export function isVideoOnlySource(source: Pick<SourceRow, 'slug' | 'feed_url'>): boolean {
  return source.slug.endsWith('-yt') || source.feed_url.includes('youtube.com/feeds/videos.xml');
}

/**
 * Only strictly reverse-chronological RSS feeds should early-stop at the first already-ingested URL.
 * Gov/WordPress/HTML sources that occasionally pin or reorder featured items are excluded.
 */
export function supportsReverseChronEarlyStop(
  source: Pick<SourceRow, 'ingestion_type' | 'is_official_gov'>,
): boolean {
  return source.ingestion_type === 'rss' && !source.is_official_gov;
}

export function trimAtFirstExisting(
  candidates: Candidate[],
  existingHashes: Set<string>,
  allowEarlyStop: boolean,
): Candidate[] {
  if (!allowEarlyStop) {
    return candidates.filter((c) => !existingHashes.has(c.urlHash));
  }
  const fresh: Candidate[] = [];
  for (const c of candidates) {
    if (existingHashes.has(c.urlHash)) break;
    fresh.push(c);
  }
  return fresh;
}

/** Normalize raw items into candidates (canonical URL, hash, Jamaica timestamp, classification). */
export async function normalizeItems(
  source: Pick<SourceRow, 'id' | 'slug' | 'feed_url' | 'is_official_gov'> & { ingestion_type?: SourceRow['ingestion_type'] },
  items: RawItem[],
  maxItems: number,
  now: Date = new Date(),
  opts?: { requireDate?: boolean },
): Promise<Candidate[]> {
  const out: Candidate[] = [];
  const seen = new Set<string>();
  const videoOnly = isVideoOnlySource(source);

  for (const item of items.slice(0, maxItems)) {
    const canonicalUrl = canonicalizeUrl(item.url);
    if (!canonicalUrl) continue;
    const urlHash = await hashUrl(canonicalUrl);
    if (seen.has(urlHash)) continue;
    seen.add(urlHash);

    let title = cleanTitle(item.title);
    if (source.slug === 'jcf-missing' && title && !/^missing\s+person\b/i.test(title)) {
      title = `Missing Person: ${title}`;
    }
    const snippet = cleanSnippet(item.snippet, 300, title);
    if (title.length < 8 || isJunkHeadline(title, snippet)) continue;
    if (videoOnly && isPromotionalVideo(title, snippet)) continue;

    const requireDate = opts?.requireDate ?? source.ingestion_type === 'html_scrape';
    if (requireDate && !parseFeedDate(item.publishedRaw)) continue;

    const publishedAt = normalizeToJamaica(item.publishedRaw, now);
    const maxAgeDays =
      source.slug === 'odpem' || source.slug === 'odpem-weather'
        ? 7
        : source.is_official_gov
          ? 90
          : 30;
    if (now.getTime() - new Date(publishedAt).getTime() > maxAgeDays * 86_400_000) continue;

    const cls = classifyArticle({
      title,
      snippet,
      feedCategories: item.feedCategories,
      isOfficialGovSource: Boolean(source.is_official_gov),
      isVideoSource: videoOnly,
    });

    const imageUrl = normalizeImageUrl(item.imageUrl, canonicalUrl);
    const videoUrl = normalizeVideoUrl(item.videoUrl, canonicalUrl);

    const isEntertainmentSource =
      source.slug === 'jamaica-star' || source.slug === 'gleaner-ent' || source.slug === 'observer-ent';
    const isWeatherSource =
      source.slug === 'jis-weather' ||
      source.slug === 'odpem' ||
      source.slug === 'odpem-weather' ||
      source.slug === 'metservice' ||
      source.slug === 'weather-jamaica-yt';
    const finalCategory = isEntertainmentSource
      ? 'Entertainment'
      : isWeatherSource
        ? 'Weather & Disaster'
        : cls.category;
    if (finalCategory === 'Entertainment' && !isLocalEntertainment(`${title} ${snippet ?? ''}`)) {
      continue;
    }

    out.push({
      sourceId: source.id,
      sourceSlug: source.slug,
      title,
      canonicalUrl,
      urlHash,
      snippet,
      imageUrl,
      videoUrl,
      isVideoOnlySource: videoOnly,
      publishedAt,
      category: finalCategory,
      parish: cls.parish,
      isGovProgram: isEntertainmentSource || isWeatherSource ? false : cls.isGovProgram,
    });
  }
  return out;
}
