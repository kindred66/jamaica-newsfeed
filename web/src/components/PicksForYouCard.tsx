'use client';

import { useState } from 'react';
import { getOrgLogo } from '@/lib/orgLogos';
import type { StoryClusterItem } from '@/lib/types';

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function PickRow({ cluster }: { cluster: StoryClusterItem }) {
  const [imgError, setImgError] = useState(false);
  const primaryArticle = cluster.articles[0];
  if (!primaryArticle) return null;

  const sourceSlug = primaryArticle.source?.slug;
  const org = getOrgLogo(
    sourceSlug,
    primaryArticle.canonical_url,
    primaryArticle.source?.name,
  );
  const sourceName =
    primaryArticle.source?.name || org.shortLabel || 'Jamaica News';
  const showPhoto = Boolean(cluster.image_url) && !imgError;

  return (
    <a
      href={primaryArticle.canonical_url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100] rounded-xl"
    >
      <div className="min-w-0 flex-1">
        {/* Source favicon + outlet name */}
        <div className="flex items-center gap-1.5">
          {org.logoUrl ? (
            <img
              src={org.logoUrl}
              alt=""
              width={14}
              height={14}
              className="h-3.5 w-3.5 shrink-0 rounded-sm object-contain"
              loading="lazy"
            />
          ) : (
            <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm bg-[#009B3A]/25 text-[8px] font-bold text-[#FED100]">
              {org.shortLabel.slice(0, 2)}
            </span>
          )}
          <span className="truncate text-[11px] font-medium text-zinc-400">
            {sourceName}
          </span>
        </div>

        {/* Bold 2-3 line headline */}
        <h3 className="mt-1 line-clamp-3 text-[13px] font-semibold leading-snug text-zinc-100 transition-colors group-hover:text-[#FED100]">
          {cluster.neutral_headline}
        </h3>

        {/* Muted timestamp + parish */}
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-400 tabular-nums">
          <span>{formatRelativeTime(cluster.last_updated_at)}</span>
          {cluster.parish_region && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{cluster.parish_region}</span>
            </>
          )}
        </div>
      </div>

      {/* Rounded square thumbnail (~72x72px) */}
      <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.04]">
        {showPhoto ? (
          <img
            src={cluster.image_url!}
            alt={cluster.neutral_headline}
            width={72}
            height={72}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#009B3A]/20 via-[#141414] to-[#FED100]/15 p-2">
            {org.logoUrl ? (
              <img
                src={org.logoUrl}
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 object-contain opacity-90"
              />
            ) : (
              <span className="text-xs font-extrabold tracking-tight text-[#FED100]">
                {org.shortLabel}
              </span>
            )}
          </div>
        )}
      </div>
    </a>
  );
}

export function PicksForYouCard({ clusters }: { clusters: StoryClusterItem[] }) {
  if (clusters.length === 0) return null;

  return (
    <section
      aria-label="Picks for you"
      className="rounded-3xl border border-white/[0.08] bg-[#141414] p-4"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold tracking-tight text-white">
          Picks for you
        </h2>
        <span className="text-[11px] font-medium text-[#FED100]">
          Around Jamaica
        </span>
      </div>

      <div className="divide-y divide-white/[0.08]">
        {clusters.slice(0, 4).map((cluster) => (
          <PickRow key={cluster.id} cluster={cluster} />
        ))}
      </div>
    </section>
  );
}
