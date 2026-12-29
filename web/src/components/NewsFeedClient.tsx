'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FEED_CATEGORIES,
  type AdPlacement,
  type AdSlotName,
  type FeedCategoryFilter,
  type StoryClusterItem,
} from '@/lib/types';
import {
  ALL_PARISHES,
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type UserPreferences,
} from '@/lib/preferences';
import { StoryCard } from './StoryCard';
import { AdSlot } from './AdSlot';
import { TrendingStrip } from './TrendingStrip';
import { HorizontalScrollRow } from './HorizontalScrollRow';
import { EmergencyAlertStrip } from './EmergencyAlertStrip';
import { PreferencesDrawer } from './PreferencesDrawer';
import { PushOptIn } from './PushOptIn';
import { FeedbackModal } from './FeedbackModal';
import { WhatsAppChannelCta } from './WhatsAppChannelCta';
import { TopFiveDigest, pickDailyTopFive } from './TopFiveDigest';
import { UtilityStrip } from './UtilityStrip';
import { PicksForYouCard } from './PicksForYouCard';
import { LiveWireFeed } from './LiveWireFeed';
import { interleaveBySource, pickDiversePicks } from '@/lib/diversity';
import {
  VideoRoundupsStrip,
  isVideoOnlyCluster,
  isYouTubeSourceSlug,
} from './VideoRoundupsStrip';

type NavTab = 'home' | 'all' | 'gov' | 'parishes' | 'saved';

const DEFERRED_CATEGORIES = new Set<string>(['Entertainment', "Regional & Int'l"]);

function isVisibleInMainFeed(cluster: StoryClusterItem): boolean {
  if (!DEFERRED_CATEGORIES.has(cluster.category)) return true;
  return cluster.source_count >= 2;
}

interface NewsFeedClientProps {
  initialClusters: StoryClusterItem[];
  ads: Partial<Record<AdSlotName, AdPlacement>>;
  totalSources?: number;
  initialTab?: 'home' | 'all' | 'gov';
}

export function NewsFeedClient({
  initialClusters,
  ads,
  totalSources: initialTotalSources = 6,
  initialTab = 'home',
}: NewsFeedClientProps) {
  const router = useRouter();
  const [clusters, setClusters] = useState<StoryClusterItem[]>(initialClusters);
  const [totalSources, setTotalSources] = useState(initialTotalSources);
  const [activeTab, setActiveTab] = useState<NavTab>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<FeedCategoryFilter>('All');
  const [selectedParish, setSelectedParish] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [showOlder, setShowOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderCursor, setOlderCursor] = useState<string | null>(null);

  const syncUrl = (
    nextTab: NavTab,
    nextCategory: FeedCategoryFilter,
    nextParish: string | null,
  ) => {
    const params = new URLSearchParams();
    if (nextCategory !== 'All') {
      params.set('category', nextCategory);
    } else if (nextTab !== 'home') {
      params.set('tab', nextTab);
    }
    if (nextParish) {
      params.set('parish', nextParish);
    }
    const qs = params.toString();
    router.replace(qs ? `/?${qs}` : '/', { scroll: false });
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paramCat = params.get('category');
    const paramTab = params.get('tab');
    const paramParish = params.get('parish');
    const paramQ = params.get('q');

    queueMicrotask(() => {
      if (paramCat && (FEED_CATEGORIES as readonly string[]).includes(paramCat)) {
        setSelectedCategory(paramCat as FeedCategoryFilter);
        setActiveTab('all');
      } else if (
        paramTab === 'all' ||
        paramTab === 'gov' ||
        paramTab === 'parishes' ||
        paramTab === 'saved'
      ) {
        setActiveTab(paramTab);
      }
      if (paramParish && ALL_PARISHES.includes(paramParish as (typeof ALL_PARISHES)[number])) {
        setSelectedParish(paramParish);
        setActiveTab('all');
      }
      if (paramQ) {
        setQuery(paramQ);
        setSearchOpen(true);
      }
    });
  }, []);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  // Hydrate saved bookmarks & local preferences, plus pre-warm /api/feed for offline cache.
  useEffect(() => {
    try {
      const raw = localStorage.getItem('ja-newsfeed-saved');
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          queueMicrotask(() => setSavedIds(parsed.filter((x): x is string => typeof x === 'string')));
        }
      }
      queueMicrotask(() => setPrefs(loadPreferences()));
    } catch {
      // ignore storage errors
    }

    const syncOfflineCache = async () => {
      try {
        const res = await fetch('/api/feed?limit=120');
        if (!res.ok) return;
        const data = (await res.json()) as { clusters?: StoryClusterItem[]; totalSources?: number };
        if (Array.isArray(data.clusters) && data.clusters.length > 0) {
          setClusters(data.clusters);
          if (typeof data.totalSources === 'number') setTotalSources(data.totalSources);
        }
      } catch {
        // Offline & no cache available
      }
    };

    syncOfflineCache();

    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  const updatePrefs = (next: UserPreferences) => {
    setPrefs(next);
    savePreferences(next);
  };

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

  // Apply muted outlets & muted categories from localStorage preferences.
  const visibleClusters = useMemo(() => {
    const mutedCats = new Set(prefs.mutedCategories);
    const mutedSrcs = new Set(prefs.mutedSources);

    return clusters
      .map((c) => {
        if (mutedSrcs.size === 0) return c;
        const keptArticles = c.articles.filter((a) => !a.source || !mutedSrcs.has(a.source.slug));
        return { ...c, articles: keptArticles };
      })
      .filter((c) => {
        if (c.articles.length === 0) return false;
        if (mutedCats.has(c.category)) return false;
        return true;
      });
  }, [clusters, prefs]);

  const newsClusters = useMemo(
    () => visibleClusters.filter(isVisibleInMainFeed),
    [visibleClusters],
  );

  const parishCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of newsClusters) {
      if (c.parish_region) map.set(c.parish_region, (map.get(c.parish_region) ?? 0) + 1);
    }
    return map;
  }, [newsClusters]);

  const govCount = useMemo(
    () => newsClusters.filter((c) => c.is_gov_program).length,
    [newsClusters],
  );

  // Rank trending stories by multi-outlet coverage first, then recency (top 5, excluding YouTube-only).
  const trendingClusters = useMemo(() => {
    return [...newsClusters]
      .filter((c) => !isVideoOnlyCluster(c))
      .sort((a, b) => {
        if (b.source_count !== a.source_count) return b.source_count - a.source_count;
        return new Date(b.last_updated_at).getTime() - new Date(a.last_updated_at).getTime();
      })
      .slice(0, 5);
  }, [newsClusters]);

  const trendingIds = useMemo(
    () => new Set(trendingClusters.map((c) => c.id)),
    [trendingClusters],
  );

  const filteredClusters = useMemo(() => {
    const q = query.trim().toLowerCase();
    const savedSet = new Set(savedIds);
    const latestMs =
      visibleClusters.length > 0
        ? Math.max(...visibleClusters.map((c) => new Date(c.last_updated_at).getTime() || 0))
        : 0;
    const fourteenDayCutoff = latestMs - 14 * 86_400_000;

    const isGovCluster = (cluster: StoryClusterItem) =>
      cluster.is_gov_program ||
      cluster.category === 'Government & Public Programs' ||
      cluster.articles.some((a) => Boolean(a.source?.is_official_gov));

    return visibleClusters.filter((cluster) => {
      if (activeTab === 'gov') {
        if (!isGovCluster(cluster) || DEFERRED_CATEGORIES.has(cluster.category)) return false;
      }
      if (activeTab === 'saved' && !savedSet.has(cluster.id)) return false;

      // Default display window: last 14 days (search, Saved tab, and "Load older" bypass this).
      if (!showOlder && !q && activeTab !== 'saved') {
        const ts = new Date(cluster.last_updated_at).getTime();
        if (!Number.isNaN(ts) && ts < fourteenDayCutoff) return false;
      }

      if (selectedParish && cluster.parish_region !== selectedParish) return false;

      if (activeTab === 'all') {
        if (selectedCategory === 'All') {
          if (!q && !isVisibleInMainFeed(cluster)) return false;
        } else if (selectedCategory === 'Videos') {
          if (!cluster.has_video && !cluster.video_url) return false;
        } else if (selectedCategory === 'Gov Programs & Public Notices') {
          if (!isGovCluster(cluster)) {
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
  }, [visibleClusters, activeTab, selectedCategory, selectedParish, query, savedIds, showOlder]);

  const handleLoadOlder = async () => {
    setLoadingOlder(true);
    setShowOlder(true);
    try {
      const params = new URLSearchParams({ limit: '100', days: '90' });
      if (olderCursor) {
        params.set('cursor', olderCursor);
      }
      const res = await fetch(`/api/feed?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          clusters?: StoryClusterItem[];
          nextCursor?: string | null;
          totalSources?: number;
        };
        if (Array.isArray(data.clusters) && data.clusters.length > 0) {
          setClusters((prev) => {
            const seen = new Set(prev.map((c) => c.id));
            const merged = [...prev];
            for (const c of data.clusters ?? []) {
              if (!seen.has(c.id)) {
                seen.add(c.id);
                merged.push(c);
              }
            }
            return merged.sort(
              (a, b) => new Date(b.last_updated_at).getTime() - new Date(a.last_updated_at).getTime(),
            );
          });
          setOlderCursor(data.nextCursor ?? null);
          if (typeof data.totalSources === 'number') setTotalSources(data.totalSources);
        }
      }
    } catch {
      // ignore offline error
    } finally {
      setLoadingOlder(false);
    }
  };

  const openParishFeed = (parish: string) => {
    setSelectedParish(parish);
    setActiveTab('all');
    syncUrl('all', selectedCategory, parish);
  };

  const isHomeDashboard =
    activeTab === 'home' && !selectedParish && !query.trim();

  return (
    <div className="min-h-screen pb-28">
      <EmergencyAlertStrip clusters={newsClusters} trending={trendingClusters} />

      {/* Modern App Header with Jamaican Flag Accent */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#060708]/90 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-[linear-gradient(90deg,#009B3A_0%,#009B3A_38%,#FED100_50%,#000000_62%,#009B3A_100%)]"
        />
        <div className="mx-auto max-w-3xl px-4 pb-2.5 pt-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              {/* Official My Jamaica News Feed Logo */}
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-white/10 sm:h-11 sm:w-11">
                <img
                  src="/logo-icon.png"
                  alt="My Jamaica News Feed logo"
                  width={44}
                  height={44}
                  fetchPriority="high"
                  className="h-full w-full scale-110 object-cover"
                />
              </div>
              <div className="min-w-0">
                <h1 className="whitespace-nowrap text-base font-bold leading-tight tracking-tight text-white sm:text-lg">
                  My Jamaica News Feed
                </h1>
                <p className="whitespace-nowrap text-[11px] font-medium leading-tight text-[#FED100] sm:text-xs">
                  {isOffline ? (
                    <span className="text-amber-300">Offline mode · showing cached headlines</span>
                  ) : (
                    'News From Yaad'
                  )}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <PushOptIn />
              <button
                type="button"
                onClick={() => setSearchOpen((prev) => !prev)}
                aria-label="Search headlines"
                aria-expanded={searchOpen}
                title="Search headlines"
                className={
                  searchOpen
                    ? 'flex h-8 w-8 items-center justify-center rounded-full bg-[#FED100]/20 text-[#FED100] ring-1 ring-[#FED100]/50 transition-colors'
                    : 'flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.07] text-zinc-300 ring-1 ring-white/10 transition-colors hover:bg-white/[0.14] hover:text-white'
                }
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setPrefsOpen(true)}
                aria-label="Open My Parish and Feed Preferences"
                title="My Parish & Preferences"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.07] text-zinc-300 ring-1 ring-white/10 transition-colors hover:bg-white/[0.14] hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                  />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
            </div>
          </div>

          {/* Collapsible Search Bar */}
          {searchOpen && (
            <div className="relative mt-2.5">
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
                ref={searchInputRef}
                id="feed-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setQuery('');
                    setSearchOpen(false);
                  }
                }}
                placeholder="Search headlines, ministries, parishes…"
                className="w-full rounded-full border border-white/15 bg-white/[0.07] py-2 pl-11 pr-10 text-sm text-white placeholder:text-zinc-500 transition-colors focus:border-[#FED100]/60 focus:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/60"
              />
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSearchOpen(false);
                }}
                aria-label="Clear and close search"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-xs text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
          )}

          {/* Category Filter Pills with Desktop Scroll Arrows & Edge Fades */}
          {(activeTab === 'home' || activeTab === 'all') && (
            <div className="mt-3">
              <HorizontalScrollRow className="gap-2 pb-0.5" label="Category filters">
                {prefs.homeParish && (
                  <button
                    type="button"
                    aria-pressed={selectedParish === prefs.homeParish}
                    onClick={() => {
                      const nextParish = selectedParish === prefs.homeParish ? null : prefs.homeParish;
                      const nextTab: NavTab = nextParish ? 'all' : activeTab;
                      setSelectedParish(nextParish);
                      if (nextParish) setActiveTab('all');
                      syncUrl(nextTab, selectedCategory, nextParish);
                    }}
                    className={
                      selectedParish === prefs.homeParish
                        ? 'shrink-0 rounded-full bg-[#FED100] px-3.5 py-1.5 text-xs font-bold text-[#060708] shadow-sm'
                        : 'shrink-0 rounded-full bg-[#FED100]/15 px-3.5 py-1.5 text-xs font-semibold text-[#FED100] ring-1 ring-[#FED100]/35 transition hover:bg-[#FED100]/25'
                    }
                  >
                    My Parish: {prefs.homeParish}
                  </button>
                )}

                <button
                  type="button"
                  aria-pressed={activeTab === 'home' && !selectedParish}
                  onClick={() => {
                    setActiveTab('home');
                    setSelectedCategory('All');
                    setSelectedParish(null);
                    syncUrl('home', 'All', null);
                  }}
                  className={
                    activeTab === 'home' && !selectedParish
                      ? 'shrink-0 rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-3.5 py-1.5 text-xs font-bold text-[#060708] shadow-sm shadow-[#009B3A]/30'
                      : 'shrink-0 rounded-full bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-zinc-300 ring-1 ring-white/10 transition hover:bg-white/[0.1] hover:text-white'
                  }
                >
                  Home
                </button>

                {FEED_CATEGORIES.filter((cat) => !prefs.mutedCategories.includes(cat)).map(
                  (category) => {
                    const active = activeTab === 'all' && selectedCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSelectedCategory(category);
                          setActiveTab('all');
                          syncUrl('all', category, selectedParish);
                        }}
                        className={
                          active
                            ? 'shrink-0 rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-3.5 py-1.5 text-xs font-bold text-[#060708] shadow-sm shadow-[#009B3A]/30'
                            : 'shrink-0 rounded-full bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-zinc-300 ring-1 ring-white/10 transition hover:bg-white/[0.1] hover:text-white'
                        }
                      >
                        {category}
                      </button>
                    );
                  },
                )}
              </HorizontalScrollRow>
            </div>
          )}

          {selectedParish && (activeTab === 'home' || activeTab === 'all') && (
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
      <main id="main-content" className="mx-auto max-w-3xl scroll-mt-28 space-y-4 px-4 pt-4">
        <AdSlot slot="top_banner" ads={ads} />
        <p className="sr-only" aria-live="polite">
          {activeTab === 'home'
            ? 'Showing Jamaica News Feed Home dashboard'
            : `Showing ${filteredClusters.length} ${filteredClusters.length === 1 ? 'story' : 'stories'}${selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}`}
        </p>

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
          <div
            role="status"
            aria-live="polite"
            className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center"
          >
            <p className="text-sm font-semibold text-zinc-200">
              {activeTab === 'saved'
                ? 'No saved stories yet.'
                : clusters.length === 0
                  ? 'No stories ingested yet.'
                  : 'No stories match your filter.'}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {activeTab === 'saved'
                ? 'Tap the bookmark icon on any story to save it for quick access.'
                : clusters.length === 0
                  ? 'Once the Cloudflare Worker runs its 15-minute sync, neutral story clusters will appear here.'
                  : 'Try clearing your search or checking your muted categories/outlets in Preferences.'}
            </p>
          </div>
        ) : isHomeDashboard ? (
          (() => {
            const nonVideoClusters = visibleClusters
              .filter((c) => !trendingIds.has(c.id) && !isVideoOnlyCluster(c) && isVisibleInMainFeed(c))
              .map((c) => ({
                ...c,
                video_url: null,
                has_video: false,
                articles: c.articles.filter(
                  (a) =>
                    !isYouTubeSourceSlug(a.source?.slug) &&
                    !/youtube\.com|youtu\.be/i.test(a.canonical_url),
                ),
              }))
              .filter((c) => c.articles.length > 0);

            const dailyTop5 = pickDailyTopFive(nonVideoClusters);
            const dailyTop5Ids = new Set(dailyTop5.map((c) => c.id));
            const picksClusters = pickDiversePicks(
              nonVideoClusters.filter((c) => !dailyTop5Ids.has(c.id)),
              4,
            );
            const picksIds = new Set(picksClusters.map((c) => c.id));
            const liveWireClusters = interleaveBySource(
              nonVideoClusters.filter(
                (c) => c.source_count === 1 && !picksIds.has(c.id) && !dailyTop5Ids.has(c.id),
              ),
              2,
            );

            const openVideosTab = () => {
              setActiveTab('all');
              setSelectedCategory('Videos');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            };

            return (
              <div className="space-y-5">
                <UtilityStrip variant="card" />
                <TopFiveDigest clusters={nonVideoClusters} />
                <TrendingStrip clusters={trendingClusters} />
                <VideoRoundupsStrip
                  clusters={visibleClusters}
                  onSeeAll={openVideosTab}
                  variant="carousel"
                />
                <PicksForYouCard clusters={picksClusters} />
                <LiveWireFeed clusters={liveWireClusters} />
              </div>
            );
          })()
        ) : (
          <div className="space-y-3.5">
            {(activeTab === 'all' && !query.trim()
              ? interleaveBySource(filteredClusters, 2)
              : filteredClusters
            ).map((cluster, idx) => (
              <Fragment key={cluster.id}>
                <StoryCard
                  cluster={cluster}
                  totalSources={totalSources}
                  saved={savedIds.includes(cluster.id)}
                  onToggleSave={toggleSave}
                />
                {(activeTab === 'all' || activeTab === 'home') && (idx + 1) % 8 === 0 && (
                  <AdSlot slot="feed_native" ads={ads} />
                )}
              </Fragment>
            ))}
          </div>
        )}

        {/* Load Older + Minimal Footer */}
        {!showOlder && !query.trim() && (activeTab === 'all' || activeTab === 'gov') && (
          <div className="pt-2 text-center">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={handleLoadOlder}
              className="rounded-full border border-white/15 bg-white/[0.05] px-5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#FED100]/50 hover:bg-white/[0.1] hover:text-white disabled:opacity-50"
            >
              {loadingOlder ? 'Loading older stories…' : 'Load older stories (beyond 14 days)'}
            </button>
          </div>
        )}

        {/* Minimal Footer */}
        <footer className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2 pt-3 text-center text-xs text-zinc-400">
          <WhatsAppChannelCta variant="footer" />
          <span aria-hidden="true" className="text-zinc-600">
            •
          </span>
          <Link
            href="/feedback"
            className="inline-flex min-h-[28px] items-center px-1.5 font-medium text-[#FED100] underline-offset-4 hover:underline"
          >
            Beta Feedback
          </Link>
          <span aria-hidden="true" className="text-zinc-600">
            •
          </span>
          <Link href="/get-app" className="inline-flex min-h-[28px] items-center px-1.5 underline-offset-4 hover:text-[#FED100] hover:underline">
            Get App
          </Link>
          <span aria-hidden="true" className="text-zinc-600">
            •
          </span>
          <Link href="/about" className="inline-flex min-h-[28px] items-center px-1.5 underline-offset-4 hover:text-zinc-200 hover:underline">
            About
          </Link>
          <span aria-hidden="true" className="text-zinc-600">
            •
          </span>
          <Link href="/privacy" className="inline-flex min-h-[28px] items-center px-1.5 underline-offset-4 hover:text-zinc-200 hover:underline">
            Privacy
          </Link>
          <span aria-hidden="true" className="text-zinc-600">
            •
          </span>
          <Link href="/terms" className="inline-flex min-h-[28px] items-center px-1.5 underline-offset-4 hover:text-zinc-200 hover:underline">
            Terms
          </Link>
          <span aria-hidden="true" className="text-zinc-600">
            •
          </span>
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="inline-flex min-h-[28px] items-center px-1.5 underline-offset-4 hover:text-zinc-200 hover:underline"
          >
            Report a broken link / Suggest a source
          </button>
          <p className="mt-1 w-full text-xs text-zinc-400">
            © 2026 My Jamaica News Feed ·{' '}
            <Link href="/feedback" className="underline-offset-4 hover:text-[#FED100] hover:underline">
              Contact &amp; Suggestions
            </Link>
          </p>
        </footer>
      </main>

      <AdSlot slot="sticky_bottom" ads={ads} />

      <PreferencesDrawer
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        prefs={prefs}
        onChange={updatePrefs}
      />

      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />

      {/* Floating Glassmorphic Bottom Navigation Dock */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-3 z-40 mx-auto w-[calc(100vw-16px)] max-w-lg sm:w-fit"
      >
        <div className="grid grid-cols-6 items-center gap-0 rounded-full border border-white/15 bg-[#12131a]/90 p-1 shadow-2xl shadow-black/70 backdrop-blur-xl sm:flex sm:gap-1 sm:p-1.5">
          {(
            [
              { id: 'home', label: 'Home', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0h6' },
              { id: 'all', label: 'All', icon: 'M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z' },
              { id: 'gov', label: 'Alerts', icon: 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
              { id: 'videos', label: 'Videos', icon: 'M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
              { id: 'parishes', label: 'Parishes', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z' },
              { id: 'saved', label: 'Saved', icon: 'M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z' },
            ] as const
          ).map((item) => {
            const active =
              item.id === 'videos'
                ? activeTab === 'all' && selectedCategory === 'Videos'
                : item.id === 'all'
                  ? activeTab === 'all' && selectedCategory !== 'Videos'
                  : activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'videos') {
                    setActiveTab('all');
                    setSelectedCategory('Videos');
                    syncUrl('all', 'Videos', selectedParish);
                  } else if (item.id === 'all') {
                    const nextCat = selectedCategory === 'Videos' ? 'All' : selectedCategory;
                    setActiveTab('all');
                    if (selectedCategory === 'Videos') setSelectedCategory('All');
                    syncUrl('all', nextCat, selectedParish);
                  } else if (item.id === 'home') {
                    setActiveTab('home');
                    setSelectedCategory('All');
                    setSelectedParish(null);
                    syncUrl('home', 'All', null);
                  } else {
                    setActiveTab(item.id);
                    syncUrl(item.id, 'All', selectedParish);
                  }
                }}
                className={
                  active
                    ? 'flex min-h-[38px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-1 py-1.5 text-[10px] font-bold text-[#060708] shadow-md shadow-[#009B3A]/30 transition-colors sm:min-h-[36px] sm:flex-row sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs'
                    : 'flex min-h-[38px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-full px-1 py-1.5 text-[10px] font-medium text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white sm:min-h-[36px] sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs'
                }
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" fill="none" stroke="currentColor" strokeWidth="2">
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
