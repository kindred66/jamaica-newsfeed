'use client';

import { Fragment, useMemo, useState } from 'react';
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
  const [activeTab, setActiveTab] = useState<'all' | 'gov'>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<FeedCategoryFilter>('All');
  const [query, setQuery] = useState('');

  const filteredClusters = useMemo(() => {
    const q = query.trim().toLowerCase();

    return initialClusters.filter((cluster) => {
      if (activeTab === 'gov') {
        if (!cluster.is_gov_program) return false;
      } else if (selectedCategory !== 'All') {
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
  }, [initialClusters, activeTab, selectedCategory, query]);

  const govCount = useMemo(
    () => initialClusters.filter((c) => c.is_gov_program).length,
    [initialClusters],
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top sticky header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto max-w-3xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-sm font-black text-amber-300 shadow-xs"
              >
                JA
              </span>
              <div>
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                  Jamaica Newsfeed
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Multi-source headlines · Zero paywalls · Gov alerts
                </p>
              </div>
            </div>
            <PushOptIn />
          </div>

          {/* Primary Tab Switcher: All News vs Gov Programs & Public Notices */}
          <nav aria-label="Feed view" className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={
                activeTab === 'all'
                  ? 'rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-900'
                  : 'rounded-lg bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }
            >
              All News
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gov')}
              className={
                activeTab === 'gov'
                  ? 'inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white'
                  : 'inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60'
              }
            >
              <span>Gov Programs &amp; Public Notices</span>
              {govCount > 0 && (
                <span className="rounded-full bg-white/25 px-1.5 py-0.2 text-[10px] font-bold">
                  {govCount}
                </span>
              )}
            </button>
          </nav>

          {/* Search bar */}
          <div className="mt-3">
            <label htmlFor="feed-search" className="sr-only">
              Search headlines or Jamaican parishes
            </label>
            <input
              id="feed-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search headlines, ministries, or parishes (e.g. St. Ann, PATH, NHT)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-emerald-500"
            />
          </div>

          {/* Category filter pills (shown on All News tab) */}
          {activeTab === 'all' && (
            <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {FEED_CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={
                      active
                        ? 'shrink-0 rounded-full bg-emerald-700 px-3 py-1 text-xs font-semibold text-white'
                        : 'shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700'
                    }
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-3xl space-y-4 px-4 pb-24 pt-4">
        <AdSlot slot="top_banner" ads={ads} />

        {activeTab === 'gov' && (
          <>
            <AdSlot slot="gov_tab_sponsor" ads={ads} />
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              Official notices, grants, scholarships, ministry updates, and public initiatives across Jamaica.
            </div>
          </>
        )}

        {filteredClusters.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {initialClusters.length === 0
                ? 'No stories ingested yet.'
                : 'No stories match your current filter.'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {initialClusters.length === 0
                ? 'Once the Cloudflare Worker runs its 15-minute sync, neutral story clusters will appear here.'
                : 'Try clearing your search or switching back to All categories.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredClusters.map((cluster, idx) => (
              <Fragment key={cluster.id}>
                <StoryCard cluster={cluster} />
                {activeTab === 'all' && (idx + 1) % 8 === 0 && (
                  <AdSlot slot="feed_native" ads={ads} />
                )}
              </Fragment>
            ))}
          </div>
        )}
      </main>

      <AdSlot slot="sticky_bottom" ads={ads} />
    </div>
  );
}
