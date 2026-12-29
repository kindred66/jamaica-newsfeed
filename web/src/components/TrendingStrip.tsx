'use client';

import type { StoryClusterItem } from '@/lib/types';
import { formatRelativeJamaica } from '@/lib/time';
import { HorizontalScrollRow } from './HorizontalScrollRow';
import { ArticleThumbnail } from './ArticleThumbnail';

const SHORT_OUTLET: Record<string, string> = {
  jis: 'JIS',
  'jis-yt': 'JIS Video',
  nationwide: 'Nationwide',
  'nationwide-yt': 'Nationwide Video',
  cvm: 'CVM TV',
  'cvm-yt': 'CVM Video',
  tvj: 'TVJ',
  'tvj-yt': 'TVJ Video',
  observer: 'Observer',
  'observer-yt': 'Observer Video',
  'gleaner-yt': 'Gleaner Video',
  'western-mirror': 'Western Mirror',
};

function TrendingCard({ cluster, priority = false }: { cluster: StoryClusterItem; priority?: boolean }) {
  const thumb =
    cluster.articles.find(
      (a) => Boolean(a.image_url) && !a.video_url && !a.source?.slug?.endsWith('-yt'),
    )?.image_url ??
    cluster.image_url ??
    cluster.articles.find((a) => Boolean(a.image_url))?.image_url ??
    null;
  const lead = cluster.articles[0];
  const leadLabel = SHORT_OUTLET[lead?.source?.slug ?? ''] ?? lead?.source?.name;

  return (
    <article className="flex w-[272px] shrink-0 snap-start flex-col justify-between rounded-3xl border border-white/[0.1] bg-gradient-to-b from-white/[0.07] to-white/[0.03] p-3.5 backdrop-blur-md transition hover:border-[#FED100]/40 sm:w-[296px]">
      <div>
        <ArticleThumbnail
          src={thumb}
          alt={cluster.neutral_headline}
          sourceSlug={lead?.source?.slug}
          sourceLabel={leadLabel}
          articleUrl={lead?.canonical_url}
          variant="trending"
          priority={priority}
        />

        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FED100]/15 px-2 py-0.5 font-semibold text-[#FED100] ring-1 ring-[#FED100]/30">
            {cluster.source_count > 1 ? `${cluster.source_count} outlets` : cluster.category}
          </span>
          <time dateTime={cluster.last_updated_at} suppressHydrationWarning className="text-zinc-400">
            {formatRelativeJamaica(cluster.last_updated_at)}
          </time>
        </div>

        <h3 className="line-clamp-3 text-sm font-semibold leading-snug text-white">
          {cluster.neutral_headline}
        </h3>
      </div>

      {lead && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5">
          {cluster.articles.slice(0, 3).map((a) => (
            <a
              key={a.id}
              href={a.canonical_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[11px] font-medium text-zinc-200 ring-1 ring-white/10 transition hover:bg-[#009B3A]/30 hover:text-white"
            >
              <span>{SHORT_OUTLET[a.source?.slug ?? ''] ?? a.source?.name ?? 'Read'}</span>
              <span aria-hidden="true" className="text-[9px] opacity-70">↗</span>
            </a>
          ))}
        </div>
      )}
    </article>
  );
}

export function TrendingStrip({ clusters }: { clusters: StoryClusterItem[] }) {
  if (clusters.length === 0) return null;

  return (
    <section aria-label="Trending news in Jamaica" className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#FED100] shadow-[0_0_8px_#FED100]" />
          <h2 className="text-sm font-bold tracking-tight text-white">
            Trending Now
          </h2>
        </div>
        <span className="text-[11px] font-medium text-zinc-400">
          Top multi-source &amp; latest stories
        </span>
      </div>

      <HorizontalScrollRow className="snap-x snap-mandatory gap-3 pb-1" label="Trending Now stories">
        {clusters.map((c, idx) => (
          <TrendingCard key={c.id} cluster={c} priority={idx < 2} />
        ))}
      </HorizontalScrollRow>
    </section>
  );
}
