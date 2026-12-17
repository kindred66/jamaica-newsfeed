import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Candidate, ClusterArticle, ClusterRow, Env, SourceRow } from './types';
import type { WorkingCluster } from './cluster';

export function createSupabaseAdmin(env: Env): SupabaseClient {
  return createClient(env.SUPABASE_URL.trim(), env.SUPABASE_SERVICE_ROLE_KEY.trim(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getActiveSources(db: SupabaseClient): Promise<SourceRow[]> {
  const { data, error, status, statusText } = await db
    .from('sources')
    .select('id, slug, name, feed_url, ingestion_type, is_official_gov, etag, last_modified, is_active, poll_interval_minutes, last_polled_at')
    .eq('is_active', true)
    .order('slug');
  if (error) {
    throw new Error(`Failed to load sources (${status} ${statusText}): ${error.message || JSON.stringify(error)}`);
  }
  return (data ?? []) as SourceRow[];
}

export async function updateSourcePollState(
  db: SupabaseClient,
  sourceId: string,
  polledAtIso: string,
  validators?: { etag: string | null; lastModified: string | null },
): Promise<void> {
  const patch: Record<string, unknown> = { last_polled_at: polledAtIso };
  if (validators) {
    patch.etag = validators.etag;
    patch.last_modified = validators.lastModified;
  }
  const { error } = await db.from('sources').update(patch).eq('id', sourceId);
  if (error) console.warn(`Failed to update poll state for ${sourceId}:`, error.message);
}

export async function findExistingHashes(db: SupabaseClient, hashes: string[]): Promise<Set<string>> {
  const existing = new Set<string>();
  for (let i = 0; i < hashes.length; i += 200) {
    const chunk = hashes.slice(i, i + 200);
    const { data, error } = await db.from('articles').select('url_hash').in('url_hash', chunk);
    if (error) throw new Error(`Failed to check existing url_hash: ${error.message}`);
    for (const row of data ?? []) {
      if (row.url_hash) existing.add(row.url_hash as string);
    }
  }
  return existing;
}

export async function getRecentClusters(
  db: SupabaseClient,
  sinceIso: string,
): Promise<Array<ClusterRow & { articles: ClusterArticle[] | null }>> {
  const { data, error } = await db
    .from('story_clusters')
    .select(
      'id, neutral_headline, neutral_summary, category, parish_region, is_gov_program, image_url, video_url, has_video, source_count, last_updated_at, created_at, articles(title, source_id, category, content_snippet, image_url, video_url)',
    )
    .gte('last_updated_at', sinceIso)
    .order('last_updated_at', { ascending: false })
    .limit(400);
  if (error) throw new Error(`Failed to load recent clusters: ${error.message}`);
  return (data ?? []) as Array<ClusterRow & { articles: ClusterArticle[] | null }>;
}

export async function matchClustersByEmbedding(
  db: SupabaseClient,
  embeddings: number[][],
  sinceIso: string,
): Promise<Map<number, string>> {
  const matches = new Map<number, string>();
  if (embeddings.length === 0) return matches;
  try {
    const { data, error } = await db.rpc('match_clusters_by_embedding', {
      query_embeddings: embeddings.map((e) => JSON.stringify(e)),
      since: sinceIso,
      min_similarity: 0.86,
    });
    if (error) {
      console.warn('Embedding RPC skipped:', error.message);
      return matches;
    }
    for (const row of (data ?? []) as Array<{ idx: number; cluster_id: string }>) {
      matches.set(row.idx, row.cluster_id);
    }
  } catch (err) {
    console.warn('Embedding RPC error:', (err as Error).message);
  }
  return matches;
}

export async function persistClusters(
  db: SupabaseClient,
  clusters: WorkingCluster[],
  nowIso: string,
): Promise<void> {
  const toInsert = clusters.filter((c) => c.isNew && c.touched);
  if (toInsert.length > 0) {
    const rows = toInsert.map((c) => ({
      id: c.id,
      neutral_headline: c.headline,
      neutral_summary: c.summary,
      category: c.category,
      parish_region: c.parish,
      is_gov_program: c.isGovProgram,
      image_url: c.imageUrl,
      video_url: c.videoUrl,
      has_video: c.hasVideo,
      source_count: c.sourceCount,
      last_updated_at: nowIso,
      created_at: c.createdAt,
    }));
    const { error } = await db.from('story_clusters').insert(rows);
    if (error) throw new Error(`Failed to insert story_clusters: ${error.message}`);
  }

  const toUpdate = clusters.filter((c) => !c.isNew && c.touched);
  for (const c of toUpdate) {
    const { error } = await db
      .from('story_clusters')
      .update({
        neutral_headline: c.headline,
        neutral_summary: c.summary,
        category: c.category,
        parish_region: c.parish,
        is_gov_program: c.isGovProgram,
        image_url: c.imageUrl,
        video_url: c.videoUrl,
        has_video: c.hasVideo,
        source_count: c.sourceCount,
        last_updated_at: nowIso,
      })
      .eq('id', c.id);
    if (error) throw new Error(`Failed to update cluster ${c.id}: ${error.message}`);
  }
}

export async function insertArticles(
  db: SupabaseClient,
  candidates: Candidate[],
  assignment: Map<string, string>,
): Promise<number> {
  if (candidates.length === 0) return 0;
  const rows = candidates.map((c) => ({
    source_id: c.sourceId,
    cluster_id: assignment.get(c.urlHash) ?? null,
    title: c.title,
    canonical_url: c.canonicalUrl,
    url_hash: c.urlHash,
    content_snippet: c.snippet,
    image_url: c.imageUrl,
    video_url: c.videoUrl,
    category: c.category,
    published_at: c.publishedAt,
    embedding: c.embedding ? JSON.stringify(c.embedding) : null,
  }));

  const { data, error } = await db
    .from('articles')
    .upsert(rows, { onConflict: 'url_hash', ignoreDuplicates: true })
    .select('id');
  if (error) throw new Error(`Failed to insert articles: ${error.message}`);
  return data?.length ?? 0;
}

export async function backfillArticleImages(db: SupabaseClient, candidates: Candidate[]): Promise<void> {
  const withImg = candidates.filter((c) => c.imageUrl);
  for (const c of withImg.slice(0, 60)) {
    await db
      .from('articles')
      .update({ image_url: c.imageUrl })
      .eq('url_hash', c.urlHash)
      .is('image_url', null);
  }
}

export async function getArticlesMissingImages(
  db: SupabaseClient,
  limit = 15,
  offset = 0,
  slugs?: string[],
): Promise<Array<{ id: string; cluster_id: string | null; canonical_url: string }>> {
  let sourceIds: string[] | null = null;
  if (slugs && slugs.length > 0) {
    const { data: srcs } = await db.from('sources').select('id').in('slug', slugs);
    sourceIds = (srcs ?? []).map((s) => s.id as string);
    if (sourceIds.length === 0) return [];
  }

  let q = db
    .from('articles')
    .select('id, cluster_id, canonical_url')
    .is('image_url', null)
    .order('published_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (sourceIds) q = q.in('source_id', sourceIds);
  const { data, error } = await q;
  if (error) throw new Error(`Failed to load articles missing images: ${error.message}`);
  return (data ?? []) as Array<{ id: string; cluster_id: string | null; canonical_url: string }>;
}

export async function setArticleImage(
  db: SupabaseClient,
  id: string,
  imageUrl: string,
  clusterId?: string | null,
): Promise<void> {
  await db.from('articles').update({ image_url: imageUrl }).eq('id', id);
  if (clusterId) {
    await db
      .from('story_clusters')
      .update({ image_url: imageUrl })
      .eq('id', clusterId)
      .is('image_url', null);
  }
}

export async function getRecentArticlesMissingVideo(
  db: SupabaseClient,
  sinceIso: string,
  limit = 15,
  offset = 0,
): Promise<Array<{ id: string; cluster_id: string | null; canonical_url: string }>> {
  const { data, error } = await db
    .from('articles')
    .select('id, cluster_id, canonical_url')
    .is('video_url', null)
    .gte('published_at', sinceIso)
    .order('published_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw new Error(`Failed to load articles missing video: ${error.message}`);
  return (data ?? []) as Array<{ id: string; cluster_id: string | null; canonical_url: string }>;
}

export async function setArticleAndClusterVideo(
  db: SupabaseClient,
  articleId: string,
  clusterId: string | null,
  videoUrl: string,
): Promise<void> {
  await db.from('articles').update({ video_url: videoUrl }).eq('id', articleId);
  if (clusterId) {
    await db
      .from('story_clusters')
      .update({ video_url: videoUrl, has_video: true })
      .eq('id', clusterId);
  }
}

export interface SyncRunInput {
  source_id: string;
  status: 'ok' | 'not_modified' | 'error';
  items_found: number;
  items_inserted: number;
  error_message: string | null;
}

export async function recordSyncRuns(db: SupabaseClient, runs: SyncRunInput[]): Promise<void> {
  if (runs.length === 0) return;
  const { error } = await db.from('sync_runs').insert(runs);
  if (error) console.error('Failed to record sync_runs:', error.message);
}

export async function getSourceStatusReport(db: SupabaseClient): Promise<unknown[]> {
  const { data, error } = await db
    .from('sources')
    .select('slug, name, feed_url, ingestion_type, is_official_gov, poll_interval_minutes, last_polled_at, is_active')
    .order('is_official_gov')
    .order('slug');
  if (error) throw new Error(`Failed to load source status: ${error.message}`);

  const { data: runs } = await db
    .from('sync_runs')
    .select('source_id, status, items_found, items_inserted, error_message, ran_at')
    .order('ran_at', { ascending: false })
    .limit(200);

  const { data: idRows } = await db.from('sources').select('id, slug');
  const idToSlug = new Map((idRows ?? []).map((r) => [r.id as string, r.slug as string]));
  const latestBySlug = new Map<string, Record<string, unknown>>();
  for (const r of runs ?? []) {
    const slug = idToSlug.get(r.source_id as string);
    if (slug && !latestBySlug.has(slug)) latestBySlug.set(slug, r as Record<string, unknown>);
  }

  return (data ?? []).map((s) => ({
    ...s,
    last_run: latestBySlug.get(s.slug as string) ?? null,
  }));
}

export interface CleanupSummary {
  deletedGeneralArticles: number;
  deletedGeneralClusters: number;
  deletedGovArticles: number;
  deletedGovClusters: number;
}

/**
 * Daily data retention cleanup:
 * - General news (non-gov): delete older than 30 days.
 * - Official government notices: delete older than 90 days.
 * Never touches user_feedback or beta_feedback.
 */
export async function runRetentionCleanup(
  db: SupabaseClient,
  now: Date = new Date(),
): Promise<CleanupSummary> {
  const cutoff30 = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const cutoff90 = new Date(now.getTime() - 90 * 86_400_000).toISOString();

  const { data: sourceRows, error: srcErr } = await db
    .from('sources')
    .select('id, is_official_gov');
  if (srcErr) throw new Error(`Cleanup failed to load sources: ${srcErr.message}`);

  const generalSourceIds = (sourceRows ?? [])
    .filter((s) => !s.is_official_gov)
    .map((s) => s.id as string);
  const govSourceIds = (sourceRows ?? [])
    .filter((s) => Boolean(s.is_official_gov))
    .map((s) => s.id as string);

  let deletedGeneralArticles = 0;
  let deletedGovArticles = 0;

  if (generalSourceIds.length > 0) {
    const { data, error } = await db
      .from('articles')
      .delete()
      .in('source_id', generalSourceIds)
      .lt('published_at', cutoff30)
      .select('id');
    if (error) throw new Error(`Cleanup general articles failed: ${error.message}`);
    deletedGeneralArticles = data?.length ?? 0;
  }

  if (govSourceIds.length > 0) {
    const { data, error } = await db
      .from('articles')
      .delete()
      .in('source_id', govSourceIds)
      .lt('published_at', cutoff90)
      .select('id');
    if (error) throw new Error(`Cleanup gov articles failed: ${error.message}`);
    deletedGovArticles = data?.length ?? 0;
  }

  const { data: delGenClusters, error: genClusterErr } = await db
    .from('story_clusters')
    .delete()
    .eq('is_gov_program', false)
    .lt('last_updated_at', cutoff30)
    .select('id');
  if (genClusterErr) throw new Error(`Cleanup general clusters failed: ${genClusterErr.message}`);

  const { data: delGovClusters, error: govClusterErr } = await db
    .from('story_clusters')
    .delete()
    .eq('is_gov_program', true)
    .lt('last_updated_at', cutoff90)
    .select('id');
  if (govClusterErr) throw new Error(`Cleanup gov clusters failed: ${govClusterErr.message}`);

  return {
    deletedGeneralArticles,
    deletedGeneralClusters: delGenClusters?.length ?? 0,
    deletedGovArticles,
    deletedGovClusters: delGovClusters?.length ?? 0,
  };
}
