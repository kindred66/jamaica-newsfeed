import type { StoryClusterItem } from '@/lib/types';
import { formatRelativeJamaica } from '@/lib/time';

export function TopFiveDigest({ clusters }: { clusters: StoryClusterItem[] }) {
  if (clusters.length === 0) return null;
  const latestMs = Math.max(...clusters.map((c) => new Date(c.last_updated_at).getTime() || 0));
  const cutoff = latestMs - 24 * 3_600_000;
  const recent = clusters.filter((c) => new Date(c.last_updated_at).getTime() >= cutoff);
  const pool = recent.length >= 5 ? recent : clusters;
  const top5 = [...pool]
    .sort((a, b) => {
      if (b.source_count !== a.source_count) return b.source_count - a.source_count;
      return new Date(b.last_updated_at).getTime() - new Date(a.last_updated_at).getTime();
    })
    .slice(0, 5);

  if (top5.length === 0) return null;

  return (
    <section
      aria-label="Today's Top 5 in Jamaica"
      className="rounded-3xl border border-[#009B3A]/25 bg-gradient-to-br from-[#009B3A]/[0.1] via-white/[0.03] to-[#FED100]/[0.06] p-4 backdrop-blur-md"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FED100] text-[11px] font-black text-[#060708]">
            5
          </span>
          <h2 className="text-sm font-bold tracking-tight text-white">
            Today&apos;s Top 5 in Jamaica
          </h2>
        </div>
        <span className="text-[11px] font-medium text-zinc-400">24h digest</span>
      </div>

      <ol className="space-y-2">
        {top5.map((c, idx) => {
          const lead = c.articles[0];
          return (
            <li key={c.id} className="flex items-start gap-2.5 text-xs">
              <span className="mt-0.5 w-4 shrink-0 font-mono text-[11px] font-bold text-[#FED100]">
                {idx + 1}.
              </span>
              <div className="min-w-0 flex-1">
                {lead ? (
                  <a
                    href={lead.canonical_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium leading-snug text-zinc-100 hover:text-[#FED100] hover:underline"
                  >
                    {c.neutral_headline}
                  </a>
                ) : (
                  <span className="font-medium leading-snug text-zinc-100">{c.neutral_headline}</span>
                )}
                <span className="ml-2 text-[11px] text-zinc-500">
                  {c.source_count > 1 ? `${c.source_count} outlets · ` : ''}
                  {formatRelativeJamaica(c.last_updated_at)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
