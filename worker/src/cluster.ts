import type { Candidate, Category, ClusterArticle, ClusterRow } from './types';
import { CATEGORIES } from './types';
import {
  EMBEDDING_MATCH_THRESHOLD,
  TEXT_MATCH_THRESHOLD,
  cosine,
  fingerprint,
  similarity,
  type Fingerprint,
} from './lib/similarity';
import { neutralHeadlineFor, neutralSummaryFrom, neutralizeHeadline, pickRepresentativeIndex } from './lib/neutral';

export interface Member {
  title: string;
  sourceId: string | null;
  sourceSlug?: string | null;
  canonicalUrl?: string | null;
  category: string | null;
  snippet: string | null;
  isGovProgram?: boolean;
  parish?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  isVideoOnlySource?: boolean;
  embedding?: number[];
}

export interface WorkingCluster {
  id: string;
  isNew: boolean;
  touched: boolean;
  headline: string;
  summary: string | null;
  category: string;
  parish: string | null;
  isGovProgram: boolean;
  imageUrl: string | null;
  videoUrl: string | null;
  hasVideo: boolean;
  sourceCountBefore: number;
  sourceCount: number;
  createdAt: string;
  members: Member[];
  fingerprints: Fingerprint[];
}

export function pickClusterImage(members: Member[]): string | null {
  // Always prefer a valid image_url from a non-video news/gov article first.
  const nonVideo = members.find((m) => Boolean(m.imageUrl) && !m.videoUrl);
  if (nonVideo?.imageUrl) return nonVideo.imageUrl;
  return members.find((m) => Boolean(m.imageUrl))?.imageUrl ?? null;
}

export function getPublisherGroup(input: {
  sourceSlug?: string | null;
  sourceId?: string | null;
  url?: string | null;
}): string {
  const slug = (input.sourceSlug ?? '').toLowerCase();
  const url = (input.url ?? '').toLowerCase();
  if (
    slug === 'jamaica-star' ||
    slug === 'gleaner-ent' ||
    slug === 'gleaner-yt' ||
    url.includes('jamaica-gleaner.com') ||
    url.includes('jamaica-star.com')
  ) {
    return 'gleaner_company';
  }
  if (
    slug === 'observer' ||
    slug === 'observer-ent' ||
    slug === 'observer-yt' ||
    url.includes('jamaicaobserver.com')
  ) {
    return 'observer_group';
  }
  return slug || input.sourceId || 'unknown';
}

export function toWorkingClusters(rows: Array<ClusterRow & { articles: ClusterArticle[] | null }>): WorkingCluster[] {
  return rows.map((row) => {
    const members: Member[] = (row.articles ?? []).map((a) => {
      const slug = Array.isArray(a.sources) ? a.sources[0]?.slug : a.sources?.slug;
      return {
        title: a.title,
        sourceId: a.source_id,
        sourceSlug: slug ?? null,
        canonicalUrl: a.canonical_url ?? null,
        category: a.category,
        snippet: a.content_snippet,
        imageUrl: a.image_url ?? null,
        videoUrl: a.video_url ?? null,
      };
    });
    const videoUrl = row.video_url ?? members.find((m) => Boolean(m.videoUrl))?.videoUrl ?? null;
    const imageUrl = pickClusterImage(members) ?? row.image_url ?? null;
    return {
      id: row.id,
      isNew: false,
      touched: false,
      headline: row.neutral_headline,
      summary: row.neutral_summary,
      category: row.category,
      parish: row.parish_region,
      isGovProgram: Boolean(row.is_gov_program),
      imageUrl,
      videoUrl,
      hasVideo: Boolean(row.has_video) || Boolean(videoUrl),
      sourceCountBefore: row.source_count ?? members.length,
      sourceCount: row.source_count ?? members.length,
      createdAt: row.created_at,
      members,
      fingerprints: [fingerprint(neutralizeHeadline(row.neutral_headline)), ...members.map((m) => fingerprint(neutralizeHeadline(m.title)))],
    };
  });
}

function bestTextMatch(fp: Fingerprint, clusters: WorkingCluster[]): { cluster: WorkingCluster; score: number } | null {
  let best: { cluster: WorkingCluster; score: number } | null = null;
  for (const cluster of clusters) {
    for (const other of cluster.fingerprints) {
      const score = similarity(fp, other);
      if (score >= TEXT_MATCH_THRESHOLD && (!best || score > best.score)) best = { cluster, score };
    }
  }
  return best;
}

function bestEmbeddingMatchAmongNew(embedding: number[], clusters: WorkingCluster[]): WorkingCluster | null {
  let best: WorkingCluster | null = null;
  let bestScore = EMBEDDING_MATCH_THRESHOLD;
  for (const cluster of clusters) {
    if (!cluster.isNew) continue;
    for (const m of cluster.members) {
      if (!m.embedding) continue;
      const score = cosine(embedding, m.embedding);
      if (score >= bestScore) {
        best = cluster;
        bestScore = score;
      }
    }
  }
  return best;
}

export interface AssignOptions {
  /** candidate index -> existing cluster id, from the DB embedding lookup. */
  embeddingMatches?: Map<number, string>;
  newId?: () => string;
  now?: Date;
}

/**
 * Assign each candidate (processed oldest first) to an existing or newly created cluster.
 * Mutates `clusters` and returns urlHash -> clusterId.
 */
export function assignCandidates(
  clusters: WorkingCluster[],
  candidates: Candidate[],
  opts: AssignOptions = {},
): Map<string, string> {
  const newId = opts.newId ?? (() => crypto.randomUUID());
  const nowIso = (opts.now ?? new Date()).toISOString();
  const byId = new Map(clusters.map((c) => [c.id, c]));
  const assignment = new Map<string, string>();

  // Process non-video news/gov candidates first, then video-only candidates.
  const order = candidates
    .map((c, i) => ({ c, i }))
    .sort((a, b) => {
      const va = a.c.isVideoOnlySource ? 1 : 0;
      const vb = b.c.isVideoOnlySource ? 1 : 0;
      if (va !== vb) return va - vb;
      return a.c.publishedAt.localeCompare(b.c.publishedAt);
    });

  for (const { c, i } of order) {
    const fp = fingerprint(neutralizeHeadline(c.title));
    let target = bestTextMatch(fp, clusters)?.cluster ?? null;

    if (!target) {
      const matchedId = opts.embeddingMatches?.get(i);
      if (matchedId) target = byId.get(matchedId) ?? null;
    }
    if (!target && c.embedding) target = bestEmbeddingMatchAmongNew(c.embedding, clusters);

    // Video-only RSS items NEVER create standalone clusters; skip if no written article/cluster matches.
    if (c.isVideoOnlySource && !target) {
      continue;
    }

    const member: Member = {
      title: c.title,
      sourceId: c.sourceId,
      sourceSlug: c.sourceSlug,
      canonicalUrl: c.canonicalUrl,
      category: c.category,
      snippet: c.snippet,
      isGovProgram: c.isGovProgram,
      parish: c.parish,
      imageUrl: c.imageUrl,
      videoUrl: c.videoUrl,
      isVideoOnlySource: c.isVideoOnlySource,
      embedding: c.embedding,
    };

    if (!target) {
      target = {
        id: newId(),
        isNew: true,
        touched: true,
        headline: c.title,
        summary: null,
        category: c.category,
        parish: c.parish,
        isGovProgram: c.isGovProgram,
        imageUrl: c.imageUrl,
        videoUrl: c.videoUrl,
        hasVideo: Boolean(c.videoUrl),
        sourceCountBefore: 0,
        sourceCount: 0,
        createdAt: nowIso,
        members: [],
        fingerprints: [],
      };
      clusters.push(target);
      byId.set(target.id, target);
    }

    target.members.push(member);
    target.fingerprints.push(fp);
    target.touched = true;
    assignment.set(c.urlHash, target.id);
  }

  for (const cluster of clusters) if (cluster.touched) recomputeCluster(cluster);
  return assignment;
}

function majorityCategory(cluster: WorkingCluster): string {
  const counts = new Map<string, number>();
  for (const m of cluster.members) {
    const cat = m.category && (CATEGORIES as readonly string[]).includes(m.category) ? m.category : 'General';
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }
  let best = cluster.category;
  let bestCount = -1;
  for (const [cat, n] of counts) {
    const better = n > bestCount || (n === bestCount && best === 'General' && cat !== 'General');
    if (better) {
      best = cat;
      bestCount = n;
    }
  }
  return best;
}

/** Recompute neutral headline/summary, category, parish, gov flag and distinct source count. */
export function recomputeCluster(cluster: WorkingCluster): void {
  // Keep written news/gov article headlines as the primary cluster headline when available.
  const writtenMembers = cluster.members.filter((m) => !m.isVideoOnlySource);
  const headlinePool = writtenMembers.length > 0 ? writtenMembers : cluster.members;
  const titles = headlinePool.map((m) => m.title);
  if (titles.length > 0) {
    cluster.headline = neutralHeadlineFor(titles);
    const rep = headlinePool[pickRepresentativeIndex(titles)];
    const withSnippet = rep?.snippet ? rep : headlinePool.find((m) => m.snippet);
    cluster.summary = neutralSummaryFrom(withSnippet?.snippet ?? null, cluster.headline) ?? cluster.summary;
  }
  cluster.category = majorityCategory(cluster) as Category;
  cluster.isGovProgram = cluster.isGovProgram || cluster.members.some((m) => m.isGovProgram);
  if (cluster.isGovProgram && cluster.category === 'General') cluster.category = 'Government & Public Programs';

  if (!cluster.videoUrl) {
    cluster.videoUrl = cluster.members.find((m) => Boolean(m.videoUrl))?.videoUrl ?? null;
  }
  cluster.hasVideo = cluster.hasVideo || Boolean(cluster.videoUrl) || cluster.members.some((m) => Boolean(m.videoUrl));
  cluster.imageUrl = pickClusterImage(cluster.members) ?? cluster.imageUrl;

  if (!cluster.parish) {
    const parishCounts = new Map<string, number>();
    for (const m of cluster.members) if (m.parish) parishCounts.set(m.parish, (parishCounts.get(m.parish) ?? 0) + 1);
    let best: string | null = null;
    let n = 0;
    for (const [p, c] of parishCounts) if (c > n) [best, n] = [p, c];
    cluster.parish = best;
  }

  const distinct = new Set(
    cluster.members.map((m) =>
      getPublisherGroup({ sourceSlug: m.sourceSlug, sourceId: m.sourceId, url: m.canonicalUrl }),
    ),
  );
  cluster.sourceCount = Math.max(1, distinct.size);
}

export type NotifyTopic = 'breaking' | 'gov';
export interface NotifyEvent {
  clusterId: string;
  headline: string;
  category: string;
  parishRegion?: string | null;
  topic: NotifyTopic;
  sourceCount: number;
}

export const BREAKING_SOURCE_THRESHOLD = 3;

/** Decide which clusters deserve a push notification this run. */
export function notificationEvents(clusters: WorkingCluster[], max = 5): NotifyEvent[] {
  const events: NotifyEvent[] = [];
  for (const c of clusters) {
    if (!c.touched) continue;
    const base = {
      clusterId: c.id,
      headline: c.headline,
      category: c.category,
      parishRegion: c.parish,
      sourceCount: c.sourceCount,
    };
    if (c.isNew && c.isGovProgram) events.push({ ...base, topic: 'gov' });
    else if (c.isNew && c.category === 'Weather & Disaster') events.push({ ...base, topic: 'breaking' });
    else if (c.sourceCountBefore < BREAKING_SOURCE_THRESHOLD && c.sourceCount >= BREAKING_SOURCE_THRESHOLD) {
      events.push({ ...base, topic: 'breaking' });
    }
  }
  return events.slice(0, max);
}
