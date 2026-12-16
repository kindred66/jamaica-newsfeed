'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  FEED_CATEGORIES,
  type AdPlacement,
  type AdSlotName,
  type FeedCategoryFilter,
  type StoryClusterItem,
} from '@/lib/types';
import { StoryCard } from './StoryCard';
import { AdSlot } from './AdSlot';
import { PushOptIn } from './PushOptIn';
import { TrendingStrip } from './TrendingStrip';

type NavTab = 'all' | 'gov' | 'parishes' | 'saved';

const ALL_PARISHES = [
  'Kingston',
  'St. Andrew',
  'St. Catherine',
  'Clarendon',
  'Manchester',
  'St. Elizabeth',
  'Westmoreland',
  'Hanover',
  'St. James',
  'Trelawny',
  'St. Ann',
  'St. Mary',
  'Portland',
  'St. Thomas',
] as const;

interface NewsFeedClientProps {
  initialClusters: StoryClusterItem[];
  ads: Partial<Record<AdSlotName, AdPlacement>>;
  initialTab?: 'all' | 'gov';
}

export function NewsFeedClient({
  initialClusters,
  ads,
  initialTab = 'all',
}: NewsFeedClientProps) {
  const [activeTab, setActiveTab] = useState<NavTab>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<FeedCategoryFilter>('All');
  const [selectedParish, setSelectedParish] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('ja-newsfeed-saved');
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          queueMicrotask(() => setSavedIds(parsed.filter((x): x is string => typeof x === 'string')));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('ja-newsfeed-saved', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const parishCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of initialClusters) {
      if (c.parish_region) map.set(c.parish_region, (map.get(c.parish_region) ?? 0) + 1);
    }
    return map;
  }, [initialClusters]);

  const govCount = useMemo(
    () => initialClusters.filter((c) => c.is_gov_program).length,
    [initialClusters],
  );

  // Rank trending stories by multi-outlet coverage first, then recency (top 5).
  const trendingClusters = useMemo(() => {
    return [...initialClusters]
      .sort((a, b) => {
        if (b.source_count !== a.source_count) return b.source_count - a.source_count;
        return new Date(b.last_updated_at).getTime() - new Date(a.last_updated_at).getTime();
      })
      .slice(0, 5);
  }, [initialClusters]);

  const filteredClusters = useMemo(() => {
    const q = query.trim().toLowerCase();
    const savedSet = new Set(savedIds);

    return initialClusters.filter((cluster) => {
      if (activeTab === 'gov' && !cluster.is_gov_program) return false;
      if (activeTab === 'saved' && !savedSet.has(cluster.id)) return false;

      if (selectedParish && cluster.parish_region !== selectedParish) return false;

      if (activeTab === 'all' && selectedCategory !== 'All') {
        if (selectedCategory === 'Gov Programs & Public Notices') {
          if (!cluster.is_gov_program && cluster.category !== 'Government & Public Programs') {
            return false;
          }
        } else if (cluster.category !== selectedCategory) {
          return false;
        }
      }

      if (!q) return true;
      const haystack = [
        cluster.neutral_headline,
        cluster.neutral_summary ?? '',
        cluster.parish_region ?? '',
        cluster.category,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [initialClusters, activeTab, selectedCategory, selectedParish, query, savedIds]);

  const openParishFeed = (parish: string) => {
    setSelectedParish(parish);
    setActiveTab('all');
  };

  return (
    <div className="min-h-screen pb-28">
      {/* Modern App Header with Jamaican Flag Accent */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#060708]/90 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-[linear-gradient(90deg,#009B3A_0%,#009B3A_38%,#FED100_50%,#000000_62%,#009B3A_100%)]"
        />
        <div className="mx-auto max-w-2xl px-4 pb-3 pt-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Jamaican Flag */}
              <div className="relative h-9 w-12 shrink-0 overflow-hidden rounded-xl bg-[#009B3A] shadow-lg shadow-[#009B3A]/20 ring-1 ring-white/15">
                <svg aria-hidden="true" viewBox="0 0 48 36" className="h-full w-full">
                  <polygon points="0,0 20,18 0,36" fill="#060708" />
                  <polygon points="48,0 28,18 48,36" fill="#060708" />
                  <path d="M0 0 L48 36 M48 0 L0 36" stroke="#FED100" strokeWidth="5.5" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white">
                  My Jamaica News Feed
                </h1>
                <p className="text-[11px] font-medium text-zinc-400">
                  Multi-source news · <span className="text-[#FED100]">Zero paywalls</span> · Gov alerts
                </p>
              </div>
            </div>
            <PushOptIn />
          </div>

          {/* Pill Search Bar */}
          <div className="relative mt-3.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
            <label htmlFor="feed-search" className="sr-only">
              Search headlines, ministries, or parishes
            </label>
            <input
              id="feed-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search headlines, ministries, parishes..."
              className="w-full rounded-full border border-white/10 bg-white/[0.06] py-2.5 pl-11 pr-4 text-sm text-white placeholder:text-zinc-500 transition focus:border-[#FED100]/60 focus:bg-white/[0.09] focus:outline-none"
            />
          </div>

          {/* Category Filter Pills */}
          {activeTab === 'all' && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5 no-scrollbar">
              {FEED_CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={
                      active
                        ? 'shrink-0 rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-3.5 py-1.5 text-xs font-bold text-[#060708] shadow-sm shadow-[#009B3A]/30'
                        : 'shrink-0 rounded-full bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-zinc-300 ring-1 ring-white/10 transition hover:bg-white/[0.1] hover:text-white'
                    }
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          )}

          {selectedParish && activeTab === 'all' && (
            <div className="mt-2.5 flex items-center gap-2 text-xs">
              <span className="text-zinc-400">Filtered by parish:</span>
              <button
                type="button"
                onClick={() => setSelectedParish(null)}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 font-semibold text-amber-200 ring-1 ring-amber-400/30 hover:bg-amber-400/25"
              >
                <span>{selectedParish}</span>
                <span aria-hidden="true">✕</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <AdSlot slot="top_banner" ads={ads} />

        {activeTab === 'all' && selectedCategory === 'All' && !selectedParish && !query.trim() && (
          <TrendingStrip clusters={trendingClusters} />
        )}

        {activeTab === 'gov' && (
          <>
            <AdSlot slot="gov_tab_sponsor" ads={ads} />
            <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-transparent p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-emerald-200">
                  Gov Programs &amp; Public Notices
                </h2>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  {govCount} active
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                Grants, scholarships, PATH/NHT/HEART-NSTA updates, ministry advisories, and official notices across Jamaica.
              </p>
            </div>
          </>
        )}

        {activeTab === 'parishes' ? (
          <section aria-label="Browse by Jamaican Parish" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ALL_PARISHES.map((parish) => {
              const count = parishCounts.get(parish) ?? 0;
              return (
                <button
                  key={parish}
                  type="button"
                  onClick={() => openParishFeed(parish)}
                  className="flex flex-col justify-between rounded-3xl border border-white/[0.08] bg-white/[0.04] p-4 text-left transition hover:border-emerald-500/40 hover:bg-white/[0.08]"
                >
                  <span className="text-sm font-semibold text-white">{parish}</span>
                  <span className="mt-3 text-xs font-medium text-zinc-400">
                    {count === 0 ? 'No recent stories' : `${count} ${count === 1 ? 'story' : 'stories'}`}
                  </span>
                </button>
              );
            })}
          </section>
        ) : filteredClusters.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center">
            <p className="text-sm font-semibold text-zinc-200">
              {activeTab === 'saved'
                ? 'No saved stories yet.'
                : initialClusters.length === 0
                  ? 'No stories ingested yet.'
                  : 'No stories match your filter.'}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {activeTab === 'saved'
                ? 'Tap the bookmark icon on any story to save it for quick access.'
                : initialClusters.length === 0
                  ? 'Once the Cloudflare Worker runs its 15-minute sync, neutral story clusters will appear here.'
                  : 'Try clearing your search or switching back to All categories.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredClusters.map((cluster, idx) => (
              <Fragment key={cluster.id}>
                <StoryCard
                  cluster={cluster}
                  saved={savedIds.includes(cluster.id)}
                  onToggleSave={toggleSave}
                />
                {activeTab === 'all' && (idx + 1) % 8 === 0 && (
                  <AdSlot slot="feed_native" ads={ads} />
                )}
              </Fragment>
            ))}
          </div>
        )}
      </main>

      <AdSlot slot="sticky_bottom" ads={ads} />

      {/* Floating Glassmorphic Bottom Navigation Dock */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-3 z-40 mx-auto w-fit max-w-[94vw]"
      >
        <div className="flex items-center gap-1 rounded-full border border-white/15 bg-[#12131a]/90 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl">
          {(
            [
              { id: 'all', label: 'Feed', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0h6' },
              { id: 'gov', label: 'Gov Alerts', icon: 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
              { id: 'parishes', label: 'Parishes', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z' },
              { id: 'saved', label: 'Saved', icon: 'M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z' },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={
                  active
                    ? 'flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-4 py-2 text-xs font-bold text-[#060708] shadow-md shadow-[#009B3A]/30 transition'
                    : 'flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.08] hover:text-white'
                }
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                </svg>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
