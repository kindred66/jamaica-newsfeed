import type { Candidate, Env, SourceRow } from './types';
import { fetchSource, normalizeItems, supportsReverseChronEarlyStop, trimAtFirstExisting } from './ingest';
import { HttpError } from './fetchers/http';
import { fetchArticleMedia, fetchOgImage } from './fetchers/og';
import { assignCandidates, notificationEvents, pickClusterImage, toWorkingClusters } from './cluster';
import { classifyArticle } from './lib/classify';
import { isJunkHeadline } from './lib/text';
import { embedTexts, neutralRewrite } from './lib/gemini';
import { canonicalizeUrl } from './lib/url';
import {
  backfillArticleImages,
  createSupabaseAdmin,
  findExistingHashes,
  getActiveSources,
  getArticlesMissingImages,
  getRecentArticlesMissingVideo,
  getRecentClusters,
  getSourceStatusReport,
  insertArticles,
  matchClustersByEmbedding,
  persistClusters,
  recordSyncRuns,
  runRetentionCleanup,
  setArticleAndClusterVideo,
  setArticleImage,
  updateSourcePollState,
  type SyncRunInput,
} from './db';

export interface RunSummary {
  sourcesChecked: number;
  itemsFound: number;
  itemsInserted: number;
  newClusters: number;
  updatedClusters: number;
  notificationsSent: number;
  errors: Array<{ slug: string; message: string }>;
}

interface SourceFetchState {
  source: SourceRow;
  status: 'ok' | 'not_modified' | 'error';
  itemsFound: number;
  itemsInserted: number;
  errorMessage: string | null;
  candidates: Candidate[];
}

export async function runIngestion(env: Env): Promise<RunSummary> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  const db = createSupabaseAdmin(env);
  const now = new Date();
  const nowIso = now.toISOString();
  const windowHours = Math.max(1, Number(env.CLUSTER_WINDOW_HOURS ?? '36') || 36);
  const maxItems = Math.max(1, Number(env.MAX_ITEMS_PER_SOURCE ?? '30') || 30);
  const maxRewrites = Math.min(2, Math.max(0, Number(env.MAX_GEMINI_REWRITES ?? '6') || 6));
  const sinceIso = new Date(now.getTime() - windowHours * 3_600_000).toISOString();

  const byOldestPoll = (a: { slug: string; last_polled_at?: string | null }, b: { slug: string; last_polled_at?: string | null }) => {
    if (!a.last_polled_at && !b.last_polled_at) return a.slug.localeCompare(b.slug);
    if (!a.last_polled_at) return -1;
    if (!b.last_polled_at) return 1;
    return a.last_polled_at.localeCompare(b.last_polled_at);
  };

  const allSources = await getActiveSources(db);
  const coreSources = allSources
    .filter((s) => (s.poll_interval_minutes ?? 15) <= 15)
    .sort(byOldestPoll)
    .slice(0, 8);
  const dueSecondary = allSources
    .filter((s) => {
      const interval = s.poll_interval_minutes ?? 15;
      if (interval <= 15) return false;
      if (!s.last_polled_at) return true;
      return now.getTime() - new Date(s.last_polled_at).getTime() >= interval * 60_000;
    })
    .sort(byOldestPoll)
    .slice(0, 2); // Hard cap at 10 total sources per run to stay well within Cloudflare free-tier 50-subrequest limit.

  const sources = [...coreSources, ...dueSecondary];
  const states: SourceFetchState[] = [];

  for (const source of sources) {
    try {
      const outcome = await fetchSource(source);
      if (outcome.kind === 'not_modified') {
        await updateSourcePollState(db, source.id, nowIso, {
          etag: outcome.etag,
          lastModified: outcome.lastModified,
          contentHash: outcome.contentHash,
          lastStatus: outcome.status,
        });
        states.push({
          source,
          status: 'not_modified',
          itemsFound: 0,
          itemsInserted: 0,
          errorMessage: null,
          candidates: [],
        });
        continue;
      }

      const candidates = await normalizeItems(source, outcome.items, maxItems, now, {
        requireDate: outcome.fromHtmlScrape,
      });
      await updateSourcePollState(db, source.id, nowIso, {
        etag: outcome.etag,
        lastModified: outcome.lastModified,
        contentHash: outcome.contentHash,
        lastStatus: outcome.status,
      });

      states.push({
        source,
        status: 'ok',
        itemsFound: outcome.items.length,
        itemsInserted: 0,
        errorMessage: null,
        candidates,
      });
    } catch (err) {
      const msg = (err as Error).message || 'Unknown fetch error';
      console.error(`[${source.slug}] fetch failed:`, msg);
      await updateSourcePollState(db, source.id, nowIso, {
        etag: source.etag,
        lastModified: source.last_modified,
        contentHash: source.content_hash,
        lastStatus: err instanceof HttpError ? err.status : 500,
      });
      states.push({
        source,
        status: 'error',
        itemsFound: 0,
        itemsInserted: 0,
        errorMessage: msg.slice(0, 500),
        candidates: [],
      });
    }
  }

  // Deduplicate across this batch and against existing DB articles by url_hash.
  const allCandidates = states.flatMap((s) => s.candidates);
  const uniqueByHash = new Map<string, Candidate>();
  for (const c of allCandidates) {
    if (!uniqueByHash.has(c.urlHash)) uniqueByHash.set(c.urlHash, c);
  }
  const existingHashes = await findExistingHashes(db, [...uniqueByHash.keys()]);
  const existingWithImages = [...uniqueByHash.values()].filter((c) => existingHashes.has(c.urlHash) && c.imageUrl);
  if (existingWithImages.length > 0) {
    await backfillArticleImages(db, existingWithImages);
  }
  const seenFreshHashes = new Set<string>();
  const freshCandidates: Candidate[] = [];
  for (const s of states) {
    const trimmed = trimAtFirstExisting(s.candidates, existingHashes, supportsReverseChronEarlyStop(s.source));
    for (const c of trimmed) {
      if (seenFreshHashes.has(c.urlHash)) continue;
      seenFreshHashes.add(c.urlHash);
      freshCandidates.push(c);
    }
  }

  let newClusters = 0;
  let updatedClusters = 0;
  let totalInserted = 0;
  let notificationsSent = 0;

  if (freshCandidates.length > 0) {
    // Open Graph / HTML media fallback for fresh articles missing a thumbnail or video (capped at 3 per run).
    const needMedia = freshCandidates.filter((c) => !c.imageUrl || !c.videoUrl).slice(0, 3);
    await Promise.all(
      needMedia.map(async (c) => {
        const media = await fetchArticleMedia(c.canonicalUrl);
        if (!c.imageUrl && media.imageUrl) c.imageUrl = media.imageUrl;
        if (!c.videoUrl && media.videoUrl) c.videoUrl = media.videoUrl;
      }),
    );

    // Optional Gemini embeddings for semantic clustering.
    const vectors = await embedTexts(
      env,
      freshCandidates.map((c) => `${c.title}\n${c.snippet ?? ''}`.trim()),
    );
    if (vectors) {
      freshCandidates.forEach((c, i) => {
        c.embedding = vectors[i];
      });
    }

    const clusterSinceIso = new Date(now.getTime() - Math.max(windowHours, 72) * 3_600_000).toISOString();
    const recentRows = await getRecentClusters(db, clusterSinceIso);
    const clusters = toWorkingClusters(recentRows);
    const embeddingMatches = vectors
      ? await matchClustersByEmbedding(db, vectors, clusterSinceIso)
      : undefined;

    const assignment = assignCandidates(clusters, freshCandidates, { embeddingMatches, now });
    const assignedCandidates = freshCandidates.filter((c) => assignment.has(c.urlHash));

    // Optional neutral rewrite via Gemini for touched multi-source clusters.
    if (env.GEMINI_API_KEY && maxRewrites > 0) {
      const multiSourceTouched = clusters.filter((c) => c.touched && c.members.length >= 2).slice(0, maxRewrites);
      for (const cluster of multiSourceTouched) {
        const rewritten = await neutralRewrite(
          env,
          cluster.members.map((m) => ({ outlet: m.sourceId ?? 'outlet', title: m.title, snippet: m.snippet })),
        );
        if (rewritten) {
          cluster.headline = rewritten.headline;
          if (rewritten.summary) cluster.summary = rewritten.summary;
        }
      }
    }

    newClusters = clusters.filter((c) => c.isNew && c.touched).length;
    updatedClusters = clusters.filter((c) => !c.isNew && c.touched).length;

    await persistClusters(db, clusters, nowIso);
    totalInserted = await insertArticles(db, assignedCandidates, assignment);

    // Count per-source insertions for sync_runs.
    const insertedPerSource = new Map<string, number>();
    for (const c of assignedCandidates) {
      insertedPerSource.set(c.sourceId, (insertedPerSource.get(c.sourceId) ?? 0) + 1);
    }
    for (const s of states) {
      if (s.status === 'ok') s.itemsInserted = insertedPerSource.get(s.source.id) ?? 0;
    }

    // Optional Web Push webhook notification.
    if (env.PUSH_WEBHOOK_URL) {
      const events = notificationEvents(clusters);
      if (events.length > 0) {
        try {
          const res = await fetch(env.PUSH_WEBHOOK_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(env.PUSH_WEBHOOK_SECRET ? { 'x-push-secret': env.PUSH_WEBHOOK_SECRET } : {}),
            },
            body: JSON.stringify({ events }),
            signal: AbortSignal.timeout(10_000),
          });
          if (res.ok) notificationsSent = events.length;
        } catch (err) {
          console.warn('Push webhook failed:', (err as Error).message);
        }
      }
    }
  }

  const syncRuns: SyncRunInput[] = states.map((s) => ({
    source_id: s.source.id,
    status: s.status,
    items_found: s.itemsFound,
    items_inserted: s.itemsInserted,
    error_message: s.errorMessage,
  }));
  await recordSyncRuns(db, syncRuns);

  // Automatically pick up thumbnails for recent articles that didn't have one yet (capped at 8/run).
  try {
    const missing = await getArticlesMissingImages(db, 8, 0);
    await Promise.all(
      missing.map(async (row) => {
        const og = await fetchOgImage(row.canonical_url);
        if (og) {
          await setArticleImage(db, row.id, canonicalizeUrl(og) ?? og);
        }
      }),
    );
  } catch (err) {
    console.warn('Auto thumbnail backfill skipped:', (err as Error).message);
  }

  return {
    sourcesChecked: sources.length,
    itemsFound: states.reduce((acc, s) => acc + s.itemsFound, 0),
    itemsInserted: totalInserted,
    newClusters,
    updatedClusters,
    notificationsSent,
    errors: states
      .filter((s) => s.status === 'error')
      .map((s) => ({ slug: s.source.slug, message: s.errorMessage ?? 'error' })),
  };
}

export default {
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    if (controller.cron === '0 3 * * *') {
      ctx.waitUntil(
        runRetentionCleanup(createSupabaseAdmin(env)).then((summary) => {
          console.log('Retention cleanup summary:', JSON.stringify(summary));
        }),
      );
      return;
    }

    ctx.waitUntil(
      runIngestion(env).then((summary) => {
        console.log('Ingestion summary:', JSON.stringify(summary));
      }),
    );
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({ ok: true, service: 'jamaica-newsfeed-worker' });
    }

    if (request.method === 'GET' && url.pathname === '/status') {
      try {
        const db = createSupabaseAdmin(env);
        const sources = await getSourceStatusReport(db);
        return Response.json({ count: sources.length, sources });
      } catch (err) {
        return Response.json({ error: (err as Error).message }, { status: 500 });
      }
    }

    if (request.method === 'POST' && url.pathname === '/backfill-images') {
      if (env.ADMIN_TOKEN && request.headers.get('Authorization') !== `Bearer ${env.ADMIN_TOKEN}`) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      try {
        const db = createSupabaseAdmin(env);
        const offset = Math.max(0, Number(url.searchParams.get('offset') ?? '0') || 0);
        const missing = await getArticlesMissingImages(db, 15, offset);
        let updated = 0;
        await Promise.all(
          missing.map(async (row) => {
            const og = await fetchOgImage(row.canonical_url);
            if (og) {
              const clean = canonicalizeUrl(og) ?? og;
              await setArticleImage(db, row.id, clean);
              updated++;
            }
          }),
        );
        return Response.json({ checked: missing.length, updated });
      } catch (err) {
        return Response.json({ error: (err as Error).message }, { status: 500 });
      }
    }

    if (request.method === 'POST' && url.pathname === '/backfill-videos') {
      if (env.ADMIN_TOKEN && request.headers.get('Authorization') !== `Bearer ${env.ADMIN_TOKEN}`) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      try {
        const db = createSupabaseAdmin(env);
        const offset = Math.max(0, Number(url.searchParams.get('offset') ?? '0') || 0);
        const sinceIso = new Date(Date.now() - 14 * 86_400_000).toISOString();
        const missing = await getRecentArticlesMissingVideo(db, sinceIso, 15, offset);
        let updated = 0;
        await Promise.all(
          missing.map(async (row) => {
            const media = await fetchArticleMedia(row.canonical_url);
            if (media.videoUrl) {
              await setArticleAndClusterVideo(db, row.id, row.cluster_id, media.videoUrl);
              updated++;
            }
          }),
        );
        return Response.json({ checked: missing.length, updated });
      } catch (err) {
        return Response.json({ error: (err as Error).message }, { status: 500 });
      }
    }

    if (request.method === 'POST' && url.pathname === '/recluster-recent') {
      if (env.ADMIN_TOKEN && request.headers.get('Authorization') !== `Bearer ${env.ADMIN_TOKEN}`) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      try {
        const db = createSupabaseAdmin(env);
        const now = new Date();
        const since48h = new Date(now.getTime() - 48 * 3_600_000).toISOString();

        // 1. Delete any junk/date-only articles & clusters.
        const { data: recentArticles, error: artErr } = await db
          .from('articles')
          .select('id, source_id, title, canonical_url, url_hash, content_snippet, image_url, video_url, published_at, sources(slug, is_official_gov)')
          .gte('created_at', since48h)
          .order('published_at', { ascending: true });
        if (artErr) throw new Error(artErr.message);

        const junkArticleIds: string[] = [];
        const validRows: Array<{
          id: string;
          source_id: string;
          title: string;
          canonical_url: string;
          url_hash: string;
          content_snippet: string | null;
          image_url: string | null;
          video_url: string | null;
          published_at: string;
          sourceSlug: string;
          isGovSource: boolean;
        }> = [];

        for (const r of recentArticles ?? []) {
          const src = Array.isArray(r.sources) ? r.sources[0] : r.sources;
          const title = (r.title as string) || '';
          if (isJunkHeadline(title)) {
            junkArticleIds.push(r.id as string);
          } else {
            validRows.push({
              id: r.id as string,
              source_id: r.source_id as string,
              title,
              canonical_url: r.canonical_url as string,
              url_hash: r.url_hash as string,
              content_snippet: (r.content_snippet as string | null) ?? null,
              image_url: (r.image_url as string | null) ?? null,
              video_url: (r.video_url as string | null) ?? null,
              published_at: r.published_at as string,
              sourceSlug: (src as { slug?: string } | null)?.slug ?? '',
              isGovSource: Boolean((src as { is_official_gov?: boolean } | null)?.is_official_gov),
            });
          }
        }

        if (junkArticleIds.length > 0) {
          await db.from('articles').delete().in('id', junkArticleIds);
        }

        // Detach valid 48h articles, delete old 48h clusters, and re-cluster cleanly.
        const validIds = validRows.map((r) => r.id);
        if (validIds.length > 0) {
          await db.from('articles').update({ cluster_id: null }).in('id', validIds);
        }
        await db.from('story_clusters').delete().gte('created_at', since48h);

        const candidates = validRows.map((r) => {
          const cls = classifyArticle({
            title: r.title,
            snippet: r.content_snippet,
            feedCategories: [],
            isOfficialGovSource: r.isGovSource,
          });
          return {
            sourceId: r.source_id,
            sourceSlug: r.sourceSlug,
            title: r.title,
            canonicalUrl: r.canonical_url,
            urlHash: r.url_hash,
            snippet: r.content_snippet,
            imageUrl: r.image_url,
            videoUrl: r.video_url,
            publishedAt: r.published_at,
            category: cls.category,
            parish: cls.parish,
            isGovProgram: cls.isGovProgram,
          };
        });

        const freshClusters = toWorkingClusters([]);
        const assignment = assignCandidates(freshClusters, candidates, { now });
        await persistClusters(db, freshClusters, now.toISOString());

        const upsertRows = validRows
          .filter((r) => assignment.has(r.url_hash))
          .map((r) => ({
            id: r.id,
            source_id: r.source_id,
            cluster_id: assignment.get(r.url_hash)!,
            title: r.title,
            canonical_url: r.canonical_url,
            url_hash: r.url_hash,
            published_at: r.published_at,
          }));
        for (let i = 0; i < upsertRows.length; i += 100) {
          const { error: upErr } = await db
            .from('articles')
            .upsert(upsertRows.slice(i, i + 100), { onConflict: 'id' });
          if (upErr) throw new Error(`Failed to relink articles: ${upErr.message}`);
        }

        // Also refresh story_clusters.image_url for any remaining 14d clusters.
        const since14d = new Date(now.getTime() - 14 * 86_400_000).toISOString();
        const { data: oldClusters } = await db
          .from('story_clusters')
          .select('id, articles(image_url, video_url, title, source_id, category, content_snippet)')
          .gte('last_updated_at', since14d);
        for (const c of oldClusters ?? []) {
          const arts = (c.articles ?? []) as Array<{
            image_url: string | null;
            video_url: string | null;
            title: string;
            source_id: string | null;
            category: string | null;
            content_snippet: string | null;
          }>;
          const bestImg = pickClusterImage(
            arts.map((a) => ({
              title: a.title,
              sourceId: a.source_id,
              category: a.category,
              snippet: a.content_snippet,
              imageUrl: a.image_url,
              videoUrl: a.video_url,
            })),
          );
          if (bestImg) {
            await db.from('story_clusters').update({ image_url: bestImg }).eq('id', c.id);
          }
        }

        return Response.json({
          junkRemoved: junkArticleIds.length,
          articlesReclustered: validRows.length,
          newClusters: freshClusters.length,
        });
      } catch (err) {
        return Response.json({ error: (err as Error).message }, { status: 500 });
      }
    }

    if (request.method === 'POST' && url.pathname === '/cleanup') {
      if (env.ADMIN_TOKEN && request.headers.get('Authorization') !== `Bearer ${env.ADMIN_TOKEN}`) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      try {
        const summary = await runRetentionCleanup(createSupabaseAdmin(env));
        return Response.json(summary);
      } catch (err) {
        return Response.json({ error: (err as Error).message }, { status: 500 });
      }
    }

    if (request.method === 'POST' && url.pathname === '/run') {
      if (env.ADMIN_TOKEN) {
        const auth = request.headers.get('Authorization');
        if (auth !== `Bearer ${env.ADMIN_TOKEN}`) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }
      }
      try {
        const summary = await runIngestion(env);
        return Response.json(summary);
      } catch (err) {
        return Response.json({ error: (err as Error).message }, { status: 500 });
      }
    }

    return Response.json({ error: 'Not found' }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
