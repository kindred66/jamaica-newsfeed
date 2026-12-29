'use client';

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

export function LiveWireFeed({ clusters }: { clusters: StoryClusterItem[] }) {
  if (clusters.length === 0) return null;

  return (
    <section
      aria-label="News Feed"
      className="rounded-3xl border border-white/[0.08] bg-[#141414] p-4"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#009B3A] opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#009B3A]" />
          </span>
          <h2 className="text-sm font-bold tracking-tight text-white">
            News Feed
          </h2>
        </div>
        <span className="text-[11px] font-medium text-zinc-400">
          Latest single-source updates
        </span>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {clusters.slice(0, 12).map((cluster) => {
          const primary = cluster.articles[0];
          if (!primary) return null;
          const org = getOrgLogo(
            primary.source?.slug,
            primary.canonical_url,
            primary.source?.name,
          );
          const sourceName =
            primary.source?.name || org.shortLabel || 'Jamaica News';

          return (
            <a
              key={cluster.id}
              href={primary.canonical_url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start justify-between gap-3 py-2.5 first:pt-1 last:pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100] rounded-lg"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                  {org.logoUrl ? (
                    <img
                      src={org.logoUrl}
                      alt={cluster.neutral_headline}
                      width={13}
                      height={13}
                      className="h-3.5 w-3.5 shrink-0 rounded-sm object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm bg-[#009B3A]/25 text-[8px] font-bold text-[#FED100]">
                      {org.shortLabel.slice(0, 2)}
                    </span>
                  )}
                  <span className="font-medium text-zinc-300">{sourceName}</span>
                  <span className="text-zinc-500" aria-hidden="true">·</span>
                  <span className="tabular-nums text-zinc-400">
                    {formatRelativeTime(cluster.last_updated_at)}
                  </span>
                  {cluster.parish_region && (
                    <>
                      <span className="text-zinc-500" aria-hidden="true">·</span>
                      <span className="text-zinc-400">{cluster.parish_region}</span>
                    </>
                  )}
                </div>
                <h3 className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-zinc-100 transition-colors group-hover:text-[#FED100]">
                  {cluster.neutral_headline}
                </h3>
              </div>

              <span
                aria-hidden="true"
                className="mt-1 shrink-0 text-xs text-zinc-600 transition-colors group-hover:text-[#FED100]"
              >
                ↗
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
