'use client';

import { useState } from 'react';
import type { StoryClusterItem } from '@/lib/types';
import { formatRelativeJamaica, formatShortDateJamaica } from '@/lib/time';
import { ArticleThumbnail } from './ArticleThumbnail';
import { extractYouTubeId, VideoModal } from './VideoModal';

const CATEGORY_STYLE: Record<string, string> = {
  'Government & Public Programs': 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  'Crime & Courts': 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30',
  Politics: 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30',
  'Business & Economy': 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30',
  'Weather & Disaster': 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  Sports: 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30',
  Entertainment: 'bg-fuchsia-500/15 text-fuchsia-300 ring-1 ring-fuchsia-500/30',
  "Regional & Int'l": 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30',
  General: 'bg-white/[0.08] text-zinc-300 ring-1 ring-white/10',
};

const SHORT_OUTLET_NAME: Record<string, string> = {
  jis: 'JIS',
  'jis-weather': 'JIS Weather',
  'jis-yt': 'JIS Video',
  odpem: 'ODPEM',
  'odpem-weather': 'ODPEM',
  metservice: 'Met Service',
  'weather-jamaica-yt': 'Weather Jamaica',
  nationwide: 'Nationwide 90FM',
  'nationwide-yt': 'Nationwide Video',
  cvm: 'CVM TV',
  'cvm-yt': 'CVM Video',
  tvj: 'TVJ',
  'tvj-yt': 'TVJ Video',
  observer: 'Observer',
  'observer-ent': 'Observer',
  'observer-yt': 'Observer Video',
  'gleaner-yt': 'Gleaner Video',
  'gleaner-ent': 'Jamaica Gleaner',
  'jamaica-star': 'Jamaica Star',
  'western-mirror': 'Western Mirror',
  jcf: 'JCF',
  'jcf-missing': 'JCF Missing',
};

interface StoryCardProps {
  cluster: StoryClusterItem;
  totalSources?: number;
  saved?: boolean;
  onToggleSave?: (id: string) => void;
}

function getPublisherGroup(slug?: string | null, url?: string | null, fallbackId?: string | null): string {
  const s = (slug ?? '').toLowerCase();
  const u = (url ?? '').toLowerCase();
  if (
    s === 'jamaica-star' ||
    s === 'gleaner-ent' ||
    s === 'gleaner-yt' ||
    u.includes('jamaica-gleaner.com') ||
    u.includes('jamaica-star.com')
  ) {
    return 'gleaner_company';
  }
  if (
    s === 'observer' ||
    s === 'observer-ent' ||
    s === 'observer-yt' ||
    u.includes('jamaicaobserver.com')
  ) {
    return 'observer_group';
  }
  return s || fallbackId || 'unknown';
}

function getCoverageBadge(cluster: StoryClusterItem, totalSources: number): { label: string; tone: string } {
  const articles = cluster.articles;
  const hasIndependent = articles.some((a) => a.source && !a.source.is_official_gov);
  const hasGov = articles.some((a) => a.source?.is_official_gov);

  if (hasGov && !hasIndependent) {
    return {
      label: 'Official Gov Only',
      tone: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
    };
  }
  const distinctGroups = new Set(
    articles.map((a) => getPublisherGroup(a.source?.slug, a.canonical_url, a.source?.id ?? a.id)),
  );
  const count = distinctGroups.size > 0 ? distinctGroups.size : cluster.source_count;
  if (count <= 1) {
    return {
      label: 'Single Source',
      tone: 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30',
    };
  }
  return {
    label: `${count}/${Math.max(count, totalSources)} outlets`,
    tone: 'bg-[#009B3A]/20 text-emerald-200 ring-1 ring-[#009B3A]/45',
  };
}

export function StoryCard({
  cluster,
  totalSources = 6,
  saved = false,
  onToggleSave,
}: StoryCardProps) {
  const badgeStyle = CATEGORY_STYLE[cluster.category] ?? CATEGORY_STYLE.General;
  const timeLabel = formatRelativeJamaica(cluster.last_updated_at);
  const shortDate = formatShortDateJamaica(cluster.last_updated_at);
  const displayTime =
    timeLabel && shortDate && timeLabel !== shortDate
      ? `${timeLabel} · ${shortDate}`
      : timeLabel;
  const thumbnailUrl =
    cluster.articles.find(
      (a) => Boolean(a.image_url) && !a.video_url && !a.source?.slug?.endsWith('-yt'),
    )?.image_url ??
    cluster.image_url ??
    cluster.articles.find((a) => Boolean(a.image_url))?.image_url ??
    null;
  const videoUrl =
    cluster.video_url ?? cluster.articles.find((a) => Boolean(a.video_url))?.video_url ?? null;
  const youtubeId = videoUrl ? extractYouTubeId(videoUrl) : null;
  const leadSlug = cluster.articles[0]?.source?.slug ?? '';
  const leadLabel = SHORT_OUTLET_NAME[leadSlug] ?? cluster.articles[0]?.source?.name;
  const [compareOpen, setCompareOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const coverage = getCoverageBadge(cluster, totalSources);
  const isJcfAlert =
    cluster.articles.some((a) => a.source?.slug === 'jcf' || a.source?.slug === 'jcf-missing') ||
    /\b(missing person|wanted|ananda alert|seek witness)\b/i.test(cluster.neutral_headline);
  const cleanSummary = (() => {
    const raw = cluster.neutral_summary?.trim();
    if (!raw) return null;
    if (/(?:PR_\s*[A-Za-z0-9_-]*|[A-Za-z0-9_-]+_Updated\b|\.pdf(?:\b|$)|^this is the official youtube channel\b)/i.test(raw)) {
      return null;
    }
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (norm(raw) === norm(cluster.neutral_headline)) return null;
    return raw;
  })();

  const handleShare = async () => {
    const sourceLines = cluster.articles
      .map((a) => `• ${SHORT_OUTLET_NAME[a.source?.slug ?? ''] ?? a.source?.name ?? 'Source'}: ${a.canonical_url}`)
      .join('\n');
    const brief = `${cluster.neutral_headline}\n\n${sourceLines}\n\nVia My Jamaica News Feed: https://www.myjamaicanewsfeed.com/`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: cluster.neutral_headline,
          text: brief,
        });
        return;
      } catch {
        // User cancelled or share failed; fall through to clipboard
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(brief);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // ignore clipboard error
      }
    }
  };

  const primaryPill =
    coverage.label !== 'Single Source' && coverage.label !== 'Official Gov Only'
      ? { label: coverage.label, tone: coverage.tone }
      : { label: cluster.category, tone: badgeStyle };

  const metaParts: string[] = [];
  if (isJcfAlert) metaParts.push('JCF Alert');
  if (cluster.is_gov_program && cluster.category !== 'Government & Public Programs') {
    metaParts.push('Gov Notice');
  }
  if (cluster.parish_region) metaParts.push(cluster.parish_region);
  if (primaryPill.label !== cluster.category) metaParts.push(cluster.category);

  return (
    <article className="group relative rounded-3xl border border-white/[0.08] bg-[#141414] p-4 transition-colors duration-200 hover:border-white/[0.16] hover:bg-[#18181b] sm:p-5">
      <div className="mb-2.5 flex items-center gap-2 text-xs">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${primaryPill.tone}`}>
          {primaryPill.label}
        </span>

        <div className="ml-auto flex items-center gap-1.5">
          <time
            dateTime={cluster.last_updated_at}
            suppressHydrationWarning
            className="mr-0.5 text-xs font-medium tabular-nums text-zinc-400"
            title={new Date(cluster.last_updated_at).toLocaleString('en-JM', { timeZone: 'America/Jamaica' })}
          >
            {displayTime}
          </time>

          <button
            type="button"
            onClick={handleShare}
            aria-label="Share story"
            title={copied ? 'Copied WhatsApp brief!' : 'Share or copy WhatsApp brief'}
            className="flex h-7 items-center gap-1 rounded-full bg-white/[0.05] px-2 text-[11px] text-zinc-400 ring-1 ring-white/10 transition-colors hover:bg-white/10 hover:text-zinc-200"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            <span aria-live="polite">
              {copied && <span className="text-[10px] font-semibold text-[#FED100]">Copied</span>}
            </span>
          </button>

          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(cluster.id)}
              aria-label={saved ? 'Remove bookmark' : 'Save story'}
              className={
                saved
                  ? 'flex h-7 w-7 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40 transition'
                  : 'flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.05] text-zinc-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-zinc-200'
              }
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-start gap-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-snug tracking-tight text-white sm:text-lg">
            {cluster.neutral_headline}
          </h2>

          {cleanSummary && (
            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-400">
              {cleanSummary}
            </p>
          )}
        </div>

        <ArticleThumbnail
          src={thumbnailUrl}
          alt={cluster.neutral_headline}
          sourceSlug={leadSlug}
          sourceLabel={leadLabel}
          articleUrl={cluster.articles[0]?.canonical_url}
          variant="card"
        />
      </div>

      {cluster.articles.length > 0 && (
        <div className="mt-3.5 border-t border-white/[0.06] pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs">
            <p className="min-w-0 flex-1 truncate text-[11px] text-zinc-400">
              {metaParts.length > 0 && (
                <>
                  <span className="text-zinc-300">{metaParts.join(' · ')}</span>
                  <span aria-hidden="true" className="mx-1.5 text-zinc-600">
                    ·
                  </span>
                </>
              )}
              {cluster.articles.map((article, i) => {
                const slug = article.source?.slug ?? '';
                const label = SHORT_OUTLET_NAME[slug] ?? article.source?.name ?? 'Source';
                return (
                  <span key={article.id}>
                    {i > 0 && <span className="text-zinc-600">, </span>}
                    <a
                      href={article.canonical_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={article.title}
                      className="font-medium text-zinc-300 underline-offset-2 transition-colors hover:text-[#FED100] hover:underline"
                    >
                      {label}
                    </a>
                  </span>
                );
              })}
            </p>

            <div className="flex shrink-0 items-center gap-1.5">
              {videoUrl &&
                (youtubeId ? (
                  <button
                    type="button"
                    onClick={() => setVideoOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FED100]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FED100] ring-1 ring-[#FED100]/40 transition-colors hover:bg-[#FED100]/25"
                  >
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden="true">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    <span>Watch</span>
                  </button>
                ) : (
                  <a
                    href={videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-[#FED100]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FED100] ring-1 ring-[#FED100]/40 transition-colors hover:bg-[#FED100]/25"
                  >
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden="true">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    <span>Watch ↗</span>
                  </a>
                ))}

              {cluster.articles.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setCompareOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-[#FED100] ring-1 ring-[#FED100]/25 transition-colors hover:bg-[#FED100]/10"
                >
                  <span>{compareOpen ? 'Hide comparison' : 'Compare'}</span>
                </button>
              )}
            </div>
          </div>

          {compareOpen && cluster.articles.length >= 2 && (
            <div className="mt-3 space-y-2 rounded-2xl border border-white/[0.08] bg-black/30 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Original outlet headlines
              </p>
              <ul className="space-y-1.5">
                {cluster.articles.map((article) => {
                  const slug = article.source?.slug ?? '';
                  const label = SHORT_OUTLET_NAME[slug] ?? article.source?.name ?? 'Source';
                  return (
                    <li key={`cmp-${article.id}`} className="text-xs">
                      <span className="mr-1.5 font-semibold text-[#FED100]">{label}:</span>
                      <a
                        href={article.canonical_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-zinc-200 underline-offset-2 hover:text-white hover:underline"
                      >
                        {article.title}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {youtubeId && videoOpen && (
        <VideoModal
          videoId={youtubeId}
          watchUrl={videoUrl}
          title={cluster.neutral_headline}
          onClose={() => setVideoOpen(false)}
        />
      )}
    </article>
  );
}
