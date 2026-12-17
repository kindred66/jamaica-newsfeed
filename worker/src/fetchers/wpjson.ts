import type { RawItem } from '../types';
import { cleanTitle } from '../lib/text';

/** Build a WordPress REST posts URL from either a site root or an explicit wp-json URL. */
export function wpPostsUrl(feedUrl: string, perPage = 20): string {
  const url = new URL(feedUrl);
  if (!url.pathname.includes('/wp-json/')) {
    url.pathname = `${url.pathname.replace(/\/+$/, '')}/wp-json/wp/v2/posts`;
  }
  if (!url.searchParams.has('per_page')) url.searchParams.set('per_page', String(perPage));
  if (!url.searchParams.has('_embed')) url.searchParams.set('_embed', 'wp:featuredmedia');
  return url.toString();
}

interface WpPost {
  link?: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  date?: string;
  date_gmt?: string;
  jetpack_featured_media_url?: string;
  _embedded?: {
    'wp:featuredmedia'?: Array<{ source_url?: string }>;
  };
}

export function parseWpPosts(json: string): RawItem[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('WordPress endpoint did not return JSON');
  }
  if (!Array.isArray(data)) throw new Error('WordPress endpoint returned an unexpected payload');

  return (data as WpPost[])
    .map((p): RawItem | null => {
      const title = cleanTitle(p.title?.rendered ?? '');
      const url = p.link ?? '';
      if (!title || !url) return null;
      // date_gmt has no zone suffix but is UTC; date is site-local (Jamaica).
      const publishedRaw = p.date_gmt ? `${p.date_gmt}Z` : (p.date ?? null);
      const imageUrl =
        p._embedded?.['wp:featuredmedia']?.[0]?.source_url ??
        p.jetpack_featured_media_url ??
        null;
      return {
        title,
        url,
        snippet: p.excerpt?.rendered ?? null,
        imageUrl,
        publishedRaw,
        feedCategories: [],
      };
    })
    .filter((x): x is RawItem => x !== null);
}
