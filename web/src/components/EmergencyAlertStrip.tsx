'use client';

import { useMemo, useState } from 'react';
import type { StoryClusterItem } from '@/lib/types';

const EMERGENCY_RE =
  /\b(?:hurricane|tropical storm|flood warning|earthquake|nwc|jps|odpem|emergency)\b/i;

const JCF_RE = /\b(?:missing person|wanted|ananda alert|seek witness|jcf)\b/i;

export function findEmergencyCluster(clusters: StoryClusterItem[]): StoryClusterItem | null {
  const cutoff = Date.now() - 12 * 3_600_000;
  for (const c of clusters) {
    const t = new Date(c.last_updated_at).getTime();
    if (Number.isNaN(t) || t < cutoff) continue;
    const text = `${c.neutral_headline} ${c.neutral_summary ?? ''}`;
    if (c.category === 'Weather & Disaster' || EMERGENCY_RE.test(text)) {
      return c;
    }
  }
  return null;
}

interface TickerItem {
  id: string;
  tag: 'JCF' | 'ALERT' | 'TRENDING';
  headline: string;
  url?: string;
}

interface EmergencyAlertStripProps {
  clusters: StoryClusterItem[];
  trending: StoryClusterItem[];
}

export function EmergencyAlertStrip({ clusters, trending }: EmergencyAlertStripProps) {
  const [dismissed, setDismissed] = useState(false);

  const items = useMemo<TickerItem[]>(() => {
    const out: TickerItem[] = [];
    const seen = new Set<string>();
    const latestMs =
      clusters.length > 0
        ? Math.max(...clusters.map((c) => new Date(c.last_updated_at).getTime() || 0))
        : 0;
    const jcfCutoff = latestMs - 72 * 3_600_000;
    const emergencyCutoff = latestMs - 12 * 3_600_000;

    // 1. JCF public alerts (missing persons, wanted, advisories)
    for (const c of clusters) {
      if (out.length >= 6) break;
      const t = new Date(c.last_updated_at).getTime();
      if (!Number.isNaN(t) && t < jcfCutoff) continue;
      const isJcfSource = c.articles.some(
        (a) => a.source?.slug === 'jcf' || a.source?.slug === 'jcf-missing',
      );
      if (isJcfSource || JCF_RE.test(c.neutral_headline)) {
        seen.add(c.id);
        out.push({
          id: c.id,
          tag: 'JCF',
          headline: c.neutral_headline,
          url: c.articles[0]?.canonical_url,
        });
      }
    }

    // 2. Emergency / Weather / Utility alerts
    for (const c of clusters) {
      if (seen.has(c.id)) continue;
      const t = new Date(c.last_updated_at).getTime();
      if (Number.isNaN(t) || t < emergencyCutoff) continue;
      const text = `${c.neutral_headline} ${c.neutral_summary ?? ''}`;
      if (c.category === 'Weather & Disaster' || EMERGENCY_RE.test(text)) {
        seen.add(c.id);
        out.push({
          id: c.id,
          tag: 'ALERT',
          headline: c.neutral_headline,
          url: c.articles[0]?.canonical_url,
        });
      }
    }

    // 3. Trending headlines
    for (const c of trending) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      out.push({
        id: c.id,
        tag: 'TRENDING',
        headline: c.neutral_headline,
        url: c.articles[0]?.canonical_url,
      });
    }

    return out;
  }, [clusters, trending]);

  if (dismissed || items.length === 0) return null;

  const hasUrgent = items.some((i) => i.tag === 'JCF' || i.tag === 'ALERT');

  const tagStyle = (tag: TickerItem['tag']) => {
    if (tag === 'JCF') return 'bg-rose-500 text-white';
    if (tag === 'ALERT') return 'bg-amber-400 text-zinc-950';
    return 'bg-[#009B3A] text-[#060708]';
  };

  const renderSequence = (copyKey: string, hiddenDuplicate = false) =>
    items.map((item) => {
      const content = (
        <span className="inline-flex items-center gap-2 whitespace-nowrap px-4">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${tagStyle(item.tag)}`}
          >
            {item.tag === 'JCF' ? 'JCF Alert' : item.tag}
          </span>
          <span className="font-medium text-zinc-100 hover:text-[#FED100]">{item.headline}</span>
          <span aria-hidden="true" className="text-zinc-400">
            •
          </span>
        </span>
      );

      return item.url ? (
        <a
          key={`${copyKey}-${item.id}`}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={hiddenDuplicate ? -1 : undefined}
          className="inline-flex items-center transition-colors"
        >
          {content}
        </a>
      ) : (
        <span key={`${copyKey}-${item.id}`} className="inline-flex items-center">
          {content}
        </span>
      );
    });

  return (
    <div
      role="region"
      aria-label="Live alerts and trending headlines"
      className={`border-b px-3 py-1.5 text-xs backdrop-blur-md ${
        hasUrgent
          ? 'border-rose-500/30 bg-gradient-to-r from-rose-950/60 via-zinc-950/80 to-amber-950/50'
          : 'border-white/[0.08] bg-zinc-950/85'
      }`}
    >
      <div className="mx-auto flex max-w-2xl items-center gap-2">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FED100] ring-1 ring-white/10">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
          Live
        </span>

        <div className="ticker-wrap relative min-w-0 flex-1 overflow-hidden">
          <div
            className="animate-ticker items-center"
            style={{ animationDuration: `${Math.max(70, items.length * 14)}s` }}
          >
            <div className="flex items-center">{renderSequence('a', false)}</div>
            <div className="flex items-center" aria-hidden="true">
              {renderSequence('b', true)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss live ticker"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
