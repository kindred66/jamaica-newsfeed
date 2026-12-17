'use client';

import { useState } from 'react';
import type { StoryClusterItem } from '@/lib/types';

const EMERGENCY_RE =
  /\b(?:hurricane|tropical storm|flood warning|earthquake|nwc|jps|odpem|emergency)\b/i;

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

export function EmergencyAlertStrip({ cluster }: { cluster: StoryClusterItem | null }) {
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  if (!cluster || dismissedId === cluster.id) return null;
  const targetUrl = cluster.articles[0]?.canonical_url;

  return (
    <div
      role="alert"
      className="border-b border-amber-500/30 bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-amber-500/20 px-4 py-2 text-xs text-amber-100 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-zinc-950">
            Alert
          </span>
          {targetUrl ? (
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate font-semibold text-amber-50 underline-offset-2 hover:underline"
            >
              {cluster.neutral_headline} ↗
            </a>
          ) : (
            <span className="truncate font-semibold text-amber-50">{cluster.neutral_headline}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDismissedId(cluster.id)}
          aria-label="Dismiss alert"
          className="shrink-0 rounded-full p-1 text-amber-200/80 hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
