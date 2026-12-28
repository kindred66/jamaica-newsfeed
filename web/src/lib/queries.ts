import { getPublicSupabase } from './supabase';
import type { AdPlacement, AdSlotName, ArticleLink, StoryClusterItem } from './types';

export interface FeedCursor {
  lastUpdatedAt: string;
  id: string;
}

export function encodeFeedCursor(cursor: FeedCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeFeedCursor(raw?: string | null): FeedCursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<FeedCursor>;
    if (
      typeof parsed.lastUpdatedAt === 'string' &&
      typeof parsed.id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(parsed.id) &&
      !Number.isNaN(Date.parse(parsed.lastUpdatedAt))
    ) {
      return { lastUpdatedAt: parsed.lastUpdatedAt, id: parsed.id };
    }
  } catch {
    // ignore malformed cursor
  }
  return null;
}

export async function fetchStoryClustersPage(
  limit = 60,
  opts?: { govOnly?: boolean; days?: number; category?: string; cursor?: string | null; offset?: number },
): Promise<{ clusters: StoryClusterItem[]; nextCursor: string | null }> {
  const supabase = getPublicSupabase();
  if (!supabase) return { clusters: [], nextCursor: null };

  let query = supabase
    .from('story_clusters')
    .select(
      `
      id,
      neutral_headline,
      neutral_summary,
      category,
      parish_region,
      is_gov_program,
      image_url,
      video_url,
      has_video,
      source_count,
      last_updated_at,
      created_at,
      articles (
        id,
        title,
        canonical_url,
        image_url,
        video_url,
        published_at,
        source:sources (
          id,
          slug,
          name,
          is_official_gov
        )
      )
    `,
    );

  if (opts?.govOnly || opts?.category === 'Gov Programs & Public Notices') {
    query = query.or('is_gov_program.eq.true,category.eq.Government & Public Programs');
  } else if (opts?.category === 'Videos') {
    query = query.eq('has_video', true);
  } else if (opts?.category && opts.category !== 'All') {
    query = query.eq('category', opts.category);
  }
  if (opts?.days && opts.days > 0) {
    const sinceIso = new Date(Date.now() - opts.days * 86_400_000).toISOString();
    query = query.gte('last_updated_at', sinceIso);
  }

  const decoded = decodeFeedCursor(opts?.cursor);
  if (decoded) {
    query = query.or(
      `last_updated_at.lt.${decoded.lastUpdatedAt},and(last_updated_at.eq.${decoded.lastUpdatedAt},id.lt.${decoded.id})`,
    );
  }

  query = query
    .order('last_updated_at', { ascending: false })
    .order('id', { ascending: false });

  if (!decoded && opts?.offset && opts.offset > 0) {
    query = query.range(opts.offset, opts.offset + limit);
  } else {
    query = query.limit(limit + 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Failed to fetch story_clusters:', error.message);
    return { clusters: [], nextCursor: null };
  }

  const rows = data ?? [];
  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;

  const clusters = sliced.map((row) => {
    const rawArticles = (row.articles ?? []) as unknown as Array<{
      id: string;
      title: string;
      canonical_url: string;
      image_url: string | null;
      video_url: string | null;
      published_at: string;
      source: ArticleLink['source'] | ArticleLink['source'][];
    }>;

    // Normalize joined source object and deduplicate by source slug so each outlet appears once per cluster.
    const seenSlugs = new Set<string>();
    const articles: ArticleLink[] = [];
    for (const a of rawArticles) {
      const src = Array.isArray(a.source) ? (a.source[0] ?? null) : a.source;
      const key = src?.slug ?? a.id;
      if (seenSlugs.has(key)) continue;
      seenSlugs.add(key);
      articles.push({
        id: a.id,
        title: a.title,
        canonical_url: a.canonical_url,
        image_url: a.image_url ?? null,
        video_url: a.video_url ?? null,
        published_at: a.published_at,
        source: src,
      });
    }

    const clusterVideoUrl =
      (row.video_url as string | null) ??
      articles.find((a) => Boolean(a.video_url))?.video_url ??
      null;

    // Prefer a valid image_url from a non-video news/gov article first.
    const nonVideoImg = articles.find(
      (a) => Boolean(a.image_url) && !a.video_url && !a.source?.slug?.endsWith('-yt'),
    )?.image_url;
    const clusterImageUrl =
      nonVideoImg ??
      (row.image_url as string | null) ??
      articles.find((a) => Boolean(a.image_url))?.image_url ??
      null;

    return {
      id: row.id as string,
      neutral_headline: row.neutral_headline as string,
      neutral_summary: (row.neutral_summary as string | null) ?? null,
      category: row.category as string,
      parish_region: (row.parish_region as string | null) ?? null,
      is_gov_program: Boolean(row.is_gov_program),
      image_url: clusterImageUrl,
      video_url: clusterVideoUrl,
      has_video: Boolean(row.has_video) || Boolean(clusterVideoUrl),
      source_count: (row.source_count as number | null) ?? articles.length,
      last_updated_at: row.last_updated_at as string,
      created_at: row.created_at as string,
      articles,
    };
  });

  const last = clusters[clusters.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeFeedCursor({ lastUpdatedAt: last.last_updated_at, id: last.id })
      : null;

  return { clusters, nextCursor };
}

export async function fetchStoryClusters(
  limit = 60,
  opts?: { govOnly?: boolean; days?: number; category?: string; cursor?: string | null; offset?: number },
): Promise<StoryClusterItem[]> {
  const { clusters } = await fetchStoryClustersPage(limit, opts);
  return clusters;
}

export async function fetchActiveSourceCount(): Promise<number> {
  const supabase = getPublicSupabase();
  if (!supabase) return 6;

  const { count, error } = await supabase
    .from('sources')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true);

  if (error || typeof count !== 'number') return 6;
  return Math.max(1, count);
}

export async function fetchActiveAds(): Promise<Partial<Record<AdSlotName, AdPlacement>>> {
  const supabase = getPublicSupabase();
  if (!supabase) return {};

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('ad_placements')
    .select(
      'id, slot_name, ad_type, sponsor_name, headline, cta_label, image_url, target_url, is_active, starts_at, ends_at',
    )
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch ad_placements:', error.message);
    return {};
  }

  const bySlot: Partial<Record<AdSlotName, AdPlacement>> = {};
  for (const row of (data ?? []) as AdPlacement[]) {
    if (row.starts_at && row.starts_at > nowIso) continue;
    if (row.ends_at && row.ends_at <= nowIso) continue;
    if (!bySlot[row.slot_name]) {
      bySlot[row.slot_name] = row;
    }
  }
  return bySlot;
}
