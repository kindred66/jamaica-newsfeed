import type { StoryClusterItem } from '@/lib/types';
import { formatRelativeJamaica } from '@/lib/time';
import { getOrgLogo } from '@/lib/orgLogos';
import { CommunityChannelButtons } from './WhatsAppChannelCta';

const PRIORITY_CATEGORIES = [
  'Politics',
  'Crime & Courts',
  'Business & Economy',
  'Government & Public Programs',
  'General',
  "Regional & Int'l",
  'Weather & Disaster',
  'Sports',
] as const;

const SHORT_CATEGORY: Record<string, string> = {
  'Government & Public Programs': 'Gov Notice',
  'Crime & Courts': 'Crime & Courts',
  'Business & Economy': 'Business',
  'Weather & Disaster': 'Weather',
};

export function pickDailyTopFive(clusters: StoryClusterItem[]): StoryClusterItem[] {
  if (clusters.length === 0) return [];

  const latestMs = Math.max(...clusters.map((c) => new Date(c.last_updated_at).getTime() || 0));
  const cutoff = latestMs - 48 * 3_600_000;
  const recent = clusters.filter((c) => new Date(c.last_updated_at).getTime() >= cutoff);
  const pool = [...(recent.length >= 5 ? recent : clusters)].sort((a, b) => {
    if (b.source_count !== a.source_count) return b.source_count - a.source_count;
    return new Date(b.last_updated_at).getTime() - new Date(a.last_updated_at).getTime();
  });

  const picked: StoryClusterItem[] = [];
  const pickedIds = new Set<string>();
  const usedCategories = new Set<string>();

  for (const cat of PRIORITY_CATEGORIES) {
    if (picked.length >= 5) break;
    const match = pool.find((c) => c.category === cat && !pickedIds.has(c.id));
    if (match) {
      picked.push(match);
      pickedIds.add(match.id);
      usedCategories.add(cat);
    }
  }

  // Fallback: fill remaining slots from any unused category first, then newest remaining stories.
  for (const c of pool) {
    if (picked.length >= 5) break;
    if (!pickedIds.has(c.id) && !usedCategories.has(c.category)) {
      picked.push(c);
      pickedIds.add(c.id);
      usedCategories.add(c.category);
    }
  }
  for (const c of pool) {
    if (picked.length >= 5) break;
    if (!pickedIds.has(c.id)) {
      picked.push(c);
      pickedIds.add(c.id);
    }
  }

  return picked;
}

export function TopFiveDigest({ clusters }: { clusters: StoryClusterItem[] }) {
  const top5 = pickDailyTopFive(clusters);
  if (top5.length === 0) return null;

  return (
    <section
      aria-label="Daily Top 5 — News From Yaad"
      className="rounded-3xl border border-[#009B3A]/30 bg-gradient-to-br from-[#009B3A]/15 via-[#141414] to-[#FED100]/10 p-4 backdrop-blur-md sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FED100] text-[11px] font-black text-[#060708]">
            5
          </span>
          <h2 className="text-sm font-bold tracking-tight text-white">
            Daily Top 5 — <span className="text-[#FED100]">News From Yaad</span>
          </h2>
        </div>
        <span className="shrink-0 text-[11px] font-medium text-zinc-400">24h brief</span>
      </div>

      <ol className="space-y-2.5">
        {top5.map((c, idx) => {
          const lead = c.articles[0];
          const org = lead
            ? getOrgLogo(lead.source?.slug, lead.canonical_url, lead.source?.name)
            : null;
          const outletLabel = org?.shortLabel || lead?.source?.name || 'Jamaica News';
          const catLabel = SHORT_CATEGORY[c.category] ?? c.category;

          return (
            <li key={c.id} className="flex items-start gap-2.5 text-xs">
              <span className="mt-0.5 w-4 shrink-0 font-mono text-[11px] font-bold text-[#FED100]">
                {idx + 1}.
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                {lead ? (
                  <a
                    href={lead.canonical_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 font-medium leading-snug text-zinc-100 hover:text-[#FED100] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
                  >
                    {c.neutral_headline}
                  </a>
                ) : (
                  <span className="min-w-0 font-medium leading-snug text-zinc-100">
                    {c.neutral_headline}
                  </span>
                )}
                <span className="shrink-0 whitespace-nowrap text-[11px] text-zinc-400">
                  {catLabel} · {outletLabel} · {formatRelativeJamaica(c.last_updated_at)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-col gap-2.5 border-t border-white/10 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] font-medium text-zinc-300">
          Get this brief every morning — join our WhatsApp or Telegram channel.
        </p>
        <CommunityChannelButtons />
      </div>
    </section>
  );
}
