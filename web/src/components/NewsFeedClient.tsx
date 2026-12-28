'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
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
import { ArticleThumbnail } from './ArticleThumbnail';
import { formatRelativeJamaica } from '@/lib/time';
import { AdSlot } from './AdSlot';
import { PushOptIn } from './PushOptIn';
import { TrendingStrip } from './TrendingStrip';
import { HorizontalScrollRow } from './HorizontalScrollRow';
import { EmergencyAlertStrip } from './EmergencyAlertStrip';
import { TopFiveDigest } from './TopFiveDigest';
import { PreferencesDrawer } from './PreferencesDrawer';
import { FeedbackModal } from './FeedbackModal';
import { WhatsAppChannelCta } from './WhatsAppChannelCta';
import {
  VideoRoundupsStrip,
  isVideoOnlyCluster,
  isYouTubeSourceSlug,
} from './VideoRoundupsStrip';

type NavTab = 'all' | 'gov' | 'parishes' | 'saved';

const DEFERRED_CATEGORIES = new Set<string>(['Entertainment', "Regional & Int'l"]);

function isVisibleInMainFeed(cluster: StoryClusterItem): boolean {
  if (!DEFERRED_CATEGORIES.has(cluster.category)) return true;
  return cluster.source_count >= 2;
}

interface NewsFeedClientProps {
  initialClusters: StoryClusterItem[];
  ads: Partial<Record<AdSlotName, AdPlacement>>;
  totalSources?: number;
  initialTab?: 'all' | 'gov';
}

export function NewsFeedClient({
  initialClusters,
  ads,
  totalSources: initialTotalSources = 6,
  initialTab = 'all',
}: NewsFeedClientProps) {
  const [clusters, setClusters] = useState<StoryClusterItem[]>(initialClusters);
  const [totalSources, setTotalSources] = useState(initialTotalSources);
  const [activeTab, setActiveTab] = useState<NavTab>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<FeedCategoryFilter>('All');
  const [selectedParish, setSelectedParish] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [showOlder, setShowOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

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
        const res = await fetch('/api/feed');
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

  // Rank trending stories by multi-outlet coverage first, then recency (top 5, excluding Entertainment).
  const trendingClusters = useMemo(() => {
    return [...newsClusters]
      .sort((a, b) => {
        if (b.source_count !== a.source_count) return b.source_count - a.source_count;
        return new Date(b.last_updated_at).getTime() - new Date(a.last_updated_at).getTime();
      })
      .slice(0, 5);
  }, [newsClusters]);

  const filteredClusters = useMemo(() => {
    const q = query.trim().toLowerCase();
    const savedSet = new Set(savedIds);
    const latestMs =
      visibleClusters.length > 0
        ? Math.max(...visibleClusters.map((c) => new Date(c.last_updated_at).getTime() || 0))
        : 0;
    const fourteenDayCutoff = latestMs - 14 * 86_400_000;

    return visibleClusters.filter((cluster) => {
      if (activeTab === 'gov') {
        if (!cluster.is_gov_program || DEFERRED_CATEGORIES.has(cluster.category)) return false;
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
  }, [visibleClusters, activeTab, selectedCategory, selectedParish, query, savedIds, showOlder]);

  const handleLoadOlder = async () => {
    setLoadingOlder(true);
    setShowOlder(true);
    try {
      const res = await fetch('/api/feed?limit=200');
      if (res.ok) {
        const data = (await res.json()) as { clusters?: StoryClusterItem[]; totalSources?: number };
        if (Array.isArray(data.clusters) && data.clusters.length > 0) {
          setClusters(data.clusters);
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
  };

  const showDigestAndTrending =
    activeTab === 'all' && selectedCategory === 'All' && !selectedParish && !query.trim();

  return (
    <div className="min-h-screen pb-28">
      <EmergencyAlertStrip clusters={newsClusters} trending={trendingClusters} />

      {/* Modern App Header with Jamaican Flag Accent */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#060708]/90 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-[linear-gradient(90deg,#009B3A_0%,#009B3A_38%,#FED100_50%,#000000_62%,#009B3A_100%)]"
        />
        <div className="mx-auto max-w-2xl px-4 pb-2.5 pt-2.5">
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
                onClick={() => setPrefsOpen(true)}
                aria-label="Open My Parish and Feed Preferences"
                title="My Parish & Preferences"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.07] text-zinc-300 ring-1 ring-white/10 transition hover:bg-white/[0.14] hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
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
              placeholder="Search headlines, ministries, parishes…"
              className="w-full rounded-full border border-white/10 bg-white/[0.06] py-2.5 pl-11 pr-4 text-sm text-white placeholder:text-zinc-500 transition-colors focus:border-[#FED100]/60 focus:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/60"
            />
          </div>

          {/* Category Filter Pills with Desktop Scroll Arrows & Edge Fades */}
          {activeTab === 'all' && (
            <div className="mt-3">
              <HorizontalScrollRow className="gap-2 pb-0.5" label="Category filters">
                {prefs.homeParish && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedParish((cur) => (cur === prefs.homeParish ? null : prefs.homeParish))
                    }
                    className={
                      selectedParish === prefs.homeParish
                        ? 'shrink-0 rounded-full bg-[#FED100] px-3.5 py-1.5 text-xs font-bold text-[#060708] shadow-sm'
                        : 'shrink-0 rounded-full bg-[#FED100]/15 px-3.5 py-1.5 text-xs font-semibold text-[#FED100] ring-1 ring-[#FED100]/35 transition hover:bg-[#FED100]/25'
                    }
                  >
                    My Parish: {prefs.homeParish}
                  </button>
                )}

                {FEED_CATEGORIES.filter((cat) => !prefs.mutedCategories.includes(cat)).map(
                  (category) => {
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
                  },
                )}
              </HorizontalScrollRow>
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
      <main id="main-content" className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <AdSlot slot="top_banner" ads={ads} />

        {showDigestAndTrending && (
          <>
            <TopFiveDigest clusters={newsClusters} />
            <WhatsAppChannelCta variant="banner" />
            <TrendingStrip clusters={trendingClusters} />
          </>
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
        ) : showDigestAndTrending ? (
          (() => {
            const articleClusters = filteredClusters
              .filter((c) => !isVideoOnlyCluster(c))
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

            const multiSource = articleClusters.filter(
              (c) => c.articles.length >= 2 || c.source_count >= 2,
            );
            const latestWire = articleClusters.filter(
              (c) => c.articles.length < 2 && c.source_count < 2,
            );
            const topMultiSource = multiSource.slice(0, 4);
            const restMultiSource = multiSource.slice(4);

            const openVideosTab = () => {
              setActiveTab('all');
              setSelectedCategory('Videos');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            };

            return (
              <div className="space-y-6">
                {topMultiSource.length > 0 && (
                  <section aria-label="Multi-Source Coverage" className="space-y-3.5">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-[#FED100]">
                        Multi-Source Coverage
                      </h2>
                      <span className="rounded-full bg-[#009B3A]/20 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-200 ring-1 ring-[#009B3A]/40">
                        {multiSource.length} stories
                      </span>
                    </div>
                    {topMultiSource.map((cluster) => (
                      <StoryCard
                        key={cluster.id}
                        cluster={cluster}
                        totalSources={totalSources}
                        saved={savedIds.includes(cluster.id)}
                        onToggleSave={toggleSave}
                      />
                    ))}
                  </section>
                )}

                <VideoRoundupsStrip clusters={visibleClusters} onSeeAll={openVideosTab} />

                {restMultiSource.length > 0 && (
                  <section aria-label="More Multi-Source Stories" className="space-y-3.5">
                    {restMultiSource.map((cluster, idx) => (
                      <Fragment key={cluster.id}>
                        <StoryCard
                          cluster={cluster}
                          totalSources={totalSources}
                          saved={savedIds.includes(cluster.id)}
                          onToggleSave={toggleSave}
                        />
                        {(idx + 1) % 6 === 0 && <AdSlot slot="feed_native" ads={ads} />}
                      </Fragment>
                    ))}
                  </section>
                )}

                {latestWire.length > 0 && (
                  <section aria-label="Latest Wire" className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                        Latest Wire
                      </h2>
                      <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-zinc-400 ring-1 ring-white/10">
                        {latestWire.length} single-source
                      </span>
                    </div>
                    <div className="divide-y divide-white/[0.06] overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md">
                      {latestWire.map((cluster) => {
                        const lead = cluster.articles[0];
                        const leadSlug = lead?.source?.slug ?? '';
                        const leadLabel = lead?.source?.name ?? leadSlug ?? 'Source';
                        const thumb =
                          cluster.articles.find(
                            (a) => Boolean(a.image_url) && !a.video_url && !a.source?.slug?.endsWith('-yt'),
                          )?.image_url ??
                          cluster.image_url ??
                          lead?.image_url ??
                          null;
                        const saved = savedIds.includes(cluster.id);
                        return (
                          <article
                            key={cluster.id}
                            className="flex items-center gap-3 p-3.5 transition-colors hover:bg-white/[0.04] sm:px-4"
                          >
                            <ArticleThumbnail
                              src={thumb}
                              sourceSlug={leadSlug}
                              sourceLabel={leadLabel}
                              articleUrl={lead?.canonical_url}
                              variant="wire"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span className="rounded-full bg-white/[0.08] px-2 py-0.5 font-semibold text-zinc-300">
                                  {cluster.category}
                                </span>
                                <span className="font-semibold text-[#FED100]">{leadLabel}</span>
                                <span className="text-zinc-500">•</span>
                                <time
                                  dateTime={cluster.last_updated_at}
                                  suppressHydrationWarning
                                  className="tabular-nums text-zinc-400"
                                >
                                  {formatRelativeJamaica(cluster.last_updated_at)}
                                </time>
                              </div>
                              {lead?.canonical_url ? (
                                <a
                                  href={lead.canonical_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="line-clamp-2 text-sm font-semibold leading-snug text-white transition-colors hover:text-[#FED100]"
                                >
                                  {cluster.neutral_headline}
                                </a>
                              ) : (
                                <p className="line-clamp-2 text-sm font-semibold leading-snug text-white">
                                  {cluster.neutral_headline}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleSave(cluster.id)}
                              aria-label={saved ? 'Remove bookmark' : 'Save story'}
                              className={
                                saved
                                  ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40'
                                  : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-zinc-400 ring-1 ring-white/10 hover:bg-white/10 hover:text-zinc-200'
                              }
                            >
                              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                              </svg>
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            );
          })()
        ) : (
          <div className="space-y-3.5">
            {filteredClusters.map((cluster, idx) => (
              <Fragment key={cluster.id}>
                <StoryCard
                  cluster={cluster}
                  totalSources={totalSources}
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
        <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 pt-3 text-center text-xs text-zinc-500">
          <WhatsAppChannelCta variant="footer" />
          <span aria-hidden="true" className="text-zinc-700">
            •
          </span>
          <Link
            href="/feedback"
            className="font-medium text-[#FED100]/90 underline-offset-4 hover:text-[#FED100] hover:underline"
          >
            Beta Feedback
          </Link>
          <span aria-hidden="true" className="text-zinc-700">
            •
          </span>
          <Link href="/get-app" className="underline-offset-4 hover:text-[#FED100] hover:underline">
            Get App
          </Link>
          <span aria-hidden="true" className="text-zinc-700">
            •
          </span>
          <Link href="/about" className="underline-offset-4 hover:text-zinc-300 hover:underline">
            About
          </Link>
          <span aria-hidden="true" className="text-zinc-700">
            •
          </span>
          <Link href="/privacy" className="underline-offset-4 hover:text-zinc-300 hover:underline">
            Privacy
          </Link>
          <span aria-hidden="true" className="text-zinc-700">
            •
          </span>
          <Link href="/terms" className="underline-offset-4 hover:text-zinc-300 hover:underline">
            Terms
          </Link>
          <span aria-hidden="true" className="text-zinc-700">
            •
          </span>
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="underline-offset-4 hover:text-zinc-300 hover:underline"
          >
            Report a broken link / Suggest a source
          </button>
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
        className="fixed inset-x-0 bottom-3 z-40 mx-auto w-fit max-w-[94vw]"
      >
        <div className="flex items-center gap-1 rounded-full border border-white/15 bg-[#12131a]/90 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl">
          {(
            [
              { id: 'all', label: 'Feed', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0h6' },
              { id: 'gov', label: 'Alerts', icon: 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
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
                    ? 'flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-3 py-2 text-[11px] font-bold text-[#060708] shadow-md shadow-[#009B3A]/30 transition sm:gap-1.5 sm:px-4 sm:text-xs'
                    : 'flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-[11px] font-medium text-zinc-400 transition hover:bg-white/[0.08] hover:text-white sm:gap-1.5 sm:px-3.5 sm:text-xs'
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
