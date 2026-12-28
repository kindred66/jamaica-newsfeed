'use client';

import { useMemo, useState } from 'react';
import type { StoryClusterItem } from '@/lib/types';
import { formatRelativeJamaica } from '@/lib/time';
import { extractYouTubeId, VideoModal } from './VideoModal';

const CHANNEL_BADGE: Record<string, string> = {
  'tvj-yt': 'TVJ',
  tvj: 'TVJ',
  'cvm-yt': 'CVM',
  cvm: 'CVM',
  'jbn-yt': 'JBN',
  jbn: 'JBN',
  'jbn-network': 'JBN',
  'jnp-yt': 'JNP',
  jnp: 'JNP',
  'jamaica-news-page': 'JNP',
  'jis-yt': 'JIS',
  'gleaner-yt': 'Gleaner',
  'observer-yt': 'Observer',
  'nationwide-yt': 'Nationwide',
};

const PRIORITY_YT_SLUGS = new Set([
  'tvj-yt',
  'cvm-yt',
  'jbn-yt',
  'jbn',
  'jbn-network',
  'jnp-yt',
  'jnp',
  'jamaica-news-page',
]);

const EDITION_RE = /\b(Morning|Evening|Midday|Prime\s*Time)\b/i;

export function isYouTubeSourceSlug(slug?: string | null): boolean {
  if (!slug) return false;
  return slug.endsWith('-yt') || PRIORITY_YT_SLUGS.has(slug);
}

export function isVideoOnlyCluster(cluster: StoryClusterItem): boolean {
  if (cluster.articles.length === 0) return Boolean(cluster.has_video || cluster.video_url);
  return cluster.articles.every(
    (a) => isYouTubeSourceSlug(a.source?.slug) || /youtube\.com|youtu\.be/i.test(a.canonical_url),
  );
}

interface RoundupItem {
  id: string;
  title: string;
  videoId: string;
  watchUrl: string;
  thumbnailUrl: string;
  channelLabel: string;
  editionBadge: string | null;
  publishedAt: string;
  isPriority: boolean;
}

interface VideoRoundupsStripProps {
  clusters: StoryClusterItem[];
  onSeeAll: () => void;
  variant?: 'carousel' | 'sidebar';
}

export function VideoRoundupsStrip({
  clusters,
  onSeeAll,
  variant = 'carousel',
}: VideoRoundupsStripProps) {
  const [activeVideo, setActiveVideo] = useState<RoundupItem | null>(null);

  const items = useMemo<RoundupItem[]>(() => {
    const seenVideoIds = new Set<string>();
    const collected: RoundupItem[] = [];

    for (const cluster of clusters) {
      const ytArticle = cluster.articles.find(
        (a) =>
          isYouTubeSourceSlug(a.source?.slug) ||
          Boolean(a.video_url && extractYouTubeId(a.video_url)) ||
          Boolean(extractYouTubeId(a.canonical_url)),
      );
      const rawVideoUrl = ytArticle?.video_url ?? cluster.video_url ?? ytArticle?.canonical_url ?? null;
      if (!rawVideoUrl) continue;

      const videoId = extractYouTubeId(rawVideoUrl);
      if (!videoId || seenVideoIds.has(videoId)) continue;
      seenVideoIds.add(videoId);

      const slug = ytArticle?.source?.slug ?? '';
      const channelLabel =
        CHANNEL_BADGE[slug] ??
        ytArticle?.source?.name?.replace(/\s*\(YouTube\)\s*$/i, '').trim() ??
        'Video';
      const title = ytArticle?.title ?? cluster.neutral_headline;
      const editionMatch = title.match(EDITION_RE);
      const editionBadge = editionMatch ? editionMatch[1] : null;
      const thumbnailUrl =
        ytArticle?.image_url ??
        cluster.image_url ??
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      collected.push({
        id: cluster.id,
        title,
        videoId,
        watchUrl: rawVideoUrl,
        thumbnailUrl,
        channelLabel,
        editionBadge,
        publishedAt: ytArticle?.published_at ?? cluster.last_updated_at,
        isPriority: PRIORITY_YT_SLUGS.has(slug),
      });
    }

    collected.sort((a, b) => {
      if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

    return collected.slice(0, 4);
  }, [clusters]);

  if (items.length === 0) return null;

  return (
    <section
      aria-label="Today's Video Roundups"
      className={
        variant === 'sidebar'
          ? 'rounded-3xl border border-white/[0.08] bg-[#141414] p-4'
          : 'border-t border-white/[0.08] pt-5'
      }
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#009B3A]/25 text-[#FED100] ring-1 ring-[#009B3A]/50"
          >
            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          <h2 className="text-sm font-bold tracking-tight text-white">
            Today&apos;s Video Roundups
          </h2>
        </div>

        <button
          type="button"
          onClick={onSeeAll}
          className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#FED100] transition-colors hover:bg-[#FED100]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/60"
        >
          See all <span aria-hidden="true">→</span>
        </button>
      </div>

      {variant === 'sidebar' ? (
        <div className="space-y-2.5">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveVideo(item)}
              className="group flex w-full items-start gap-3 rounded-2xl border border-white/[0.06] bg-[#0A0A0A]/60 p-2 text-left transition-colors hover:border-[#FED100]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/70"
            >
              <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-[#0A0A0A]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.thumbnailUrl}
                  alt={item.title}
                  width={112}
                  height={63}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center bg-black/25"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-[#FED100] ring-1 ring-[#FED100]/60">
                    <svg viewBox="0 0 24 24" className="ml-0.5 h-3 w-3" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-1.5">
                  <span className="rounded-full bg-[#009B3A]/25 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#FED100]">
                    {item.channelLabel}
                  </span>
                  {item.editionBadge && (
                    <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[9px] font-semibold text-zinc-200">
                      {item.editionBadge}
                    </span>
                  )}
                </div>
                <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-zinc-100 group-hover:text-white">
                  {item.title}
                </h3>
                <time
                  dateTime={item.publishedAt}
                  suppressHydrationWarning
                  className="mt-1 block text-[10px] font-medium tabular-nums text-zinc-400"
                >
                  {formatRelativeJamaica(item.publishedAt)}
                </time>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveVideo(item)}
              className="group flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#141414] text-left transition-colors hover:border-[#FED100]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/70 sm:w-[268px]"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-[#0A0A0A]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.thumbnailUrl}
                  alt={item.title}
                  width={268}
                  height={151}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
                />

                {/* Channel + Optional Edition Badges */}
                <div className="absolute left-2 top-2 flex items-center gap-1.5">
                  <span className="rounded-full bg-[#0A0A0A]/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FED100] ring-1 ring-[#FED100]/40 backdrop-blur-xs">
                    {item.channelLabel}
                  </span>
                  {item.editionBadge && (
                    <span className="rounded-full bg-[#009B3A]/90 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {item.editionBadge}
                    </span>
                  )}
                </div>

                {/* Subtle Play Overlay */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-[#FED100] ring-1 ring-[#FED100]/60 backdrop-blur-xs transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#009B3A]/85 group-hover:text-white">
                    <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-3">
                <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-zinc-100 group-hover:text-white">
                  {item.title}
                </h3>
                <time
                  dateTime={item.publishedAt}
                  suppressHydrationWarning
                  className="mt-2 block text-[11px] font-medium tabular-nums text-zinc-400"
                >
                  {formatRelativeJamaica(item.publishedAt)}
                </time>
              </div>
            </button>
          ))}
        </div>
      )}

      {activeVideo && (
        <VideoModal
          videoId={activeVideo.videoId}
          watchUrl={activeVideo.watchUrl}
          title={activeVideo.title}
          onClose={() => setActiveVideo(null)}
        />
      )}
    </section>
  );
}
