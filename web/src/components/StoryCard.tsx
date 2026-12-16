'use client';

import { useState } from 'react';
import type { StoryClusterItem } from '@/lib/types';
import { formatRelativeJamaica } from '@/lib/time';

const CATEGORY_STYLE: Record<string, string> = {
  'Government & Public Programs': 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  'Crime & Courts': 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30',
  Politics: 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30',
  'Business & Economy': 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30',
  'Weather & Disaster': 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  Sports: 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30',
  General: 'bg-white/[0.08] text-zinc-300 ring-1 ring-white/10',
};

const SHORT_OUTLET_NAME: Record<string, string> = {
  jis: 'JIS',
  nationwide: 'Nationwide 90FM',
  cvm: 'CVM TV',
  tvj: 'TVJ',
  observer: 'Observer',
  'western-mirror': 'Western Mirror',
};

interface StoryCardProps {
  cluster: StoryClusterItem;
  saved?: boolean;
  onToggleSave?: (id: string) => void;
}

export function StoryCard({ cluster, saved = false, onToggleSave }: StoryCardProps) {
  const badgeStyle = CATEGORY_STYLE[cluster.category] ?? CATEGORY_STYLE.General;
  const timeLabel = formatRelativeJamaica(cluster.last_updated_at);
  const thumbnailUrl = cluster.articles.find((a) => Boolean(a.image_url))?.image_url ?? null;
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group relative rounded-3xl border border-white/[0.08] bg-white/[0.035] p-4 backdrop-blur-md transition-all duration-200 hover:border-white/[0.16] hover:bg-white/[0.055] sm:p-5">
      <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeStyle}`}>
          {cluster.category}
        </span>

        {cluster.is_gov_program && cluster.category !== 'Government & Public Programs' && (
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
            Gov Notice
          </span>
        )}

        {cluster.parish_region && (
          <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300 ring-1 ring-white/10">
            {cluster.parish_region}
          </span>
        )}

        <div className="ml-auto flex items-center gap-2">
          <time
            dateTime={cluster.last_updated_at}
            className="text-[11px] font-medium text-zinc-400"
            title={new Date(cluster.last_updated_at).toLocaleString('en-JM', { timeZone: 'America/Jamaica' })}
          >
            {timeLabel}
          </time>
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

          {cluster.neutral_summary && (
            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-400">
              {cluster.neutral_summary}
            </p>
          )}
        </div>

        {thumbnailUrl && !imgFailed && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbnailUrl}
            alt=""
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-20 w-20 shrink-0 rounded-2xl bg-white/[0.06] object-cover ring-1 ring-white/10 sm:h-24 sm:w-24"
          />
        )}
      </div>

      {cluster.articles.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
          <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            {cluster.articles.length === 1 ? 'Source' : `${cluster.articles.length} Sources`}
          </span>
          {cluster.articles.map((article) => {
            const slug = article.source?.slug ?? '';
            const label = SHORT_OUTLET_NAME[slug] ?? article.source?.name ?? 'Source';
            const isGov = article.source?.is_official_gov;
            return (
              <a
                key={article.id}
                href={article.canonical_url}
                target="_blank"
                rel="noopener noreferrer"
                title={article.title}
                className={
                  isGov
                    ? 'inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25'
                    : 'inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1 text-xs font-medium text-zinc-200 ring-1 ring-white/10 transition hover:bg-white/[0.12] hover:text-white'
                }
              >
                <span>{label}</span>
                <span aria-hidden="true" className="text-[10px] opacity-60">
                  ↗
                </span>
              </a>
            );
          })}
        </div>
      )}
    </article>
  );
}
