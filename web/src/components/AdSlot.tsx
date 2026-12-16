'use client';

import { useEffect, useRef, useState } from 'react';
import type { AdPlacement, AdSlotName } from '@/lib/types';

interface AdSlotProps {
  slot: AdSlotName;
  ads: Partial<Record<AdSlotName, AdPlacement>>;
}

function isCurrentlyLive(ad: AdPlacement | undefined): ad is AdPlacement {
  if (!ad || !ad.is_active) return false;
  const now = Date.now();
  if (ad.starts_at && new Date(ad.starts_at).getTime() > now) return false;
  if (ad.ends_at && new Date(ad.ends_at).getTime() <= now) return false;
  return true;
}

export function AdSlot({ slot, ads }: AdSlotProps) {
  const ad = ads[slot];
  const [dismissed, setDismissed] = useState(false);
  const impressionSent = useRef(false);

  const live = isCurrentlyLive(ad);

  useEffect(() => {
    if (!live || dismissed || impressionSent.current) return;
    impressionSent.current = true;
    fetch('/api/ads/impression', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adId: ad.id }),
      keepalive: true,
    }).catch(() => {});
  }, [live, dismissed, ad?.id]);

  // Return null when no active ad exists so there are zero empty boxes or layout shifts.
  if (!live || dismissed) return null;

  if (ad.ad_type === 'network_script') {
    const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
    return (
      <aside
        aria-label="Sponsored advertisement"
        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
      >
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Sponsored
          </span>
        </div>
        {clientId ? (
          <ins
            className="adsbygoogle block min-h-[90px] w-full"
            data-ad-client={clientId}
            data-ad-slot={ad.headline ?? ''}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        ) : (
          <div className="flex min-h-[72px] items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400 dark:border-slate-700">
            Ad network slot ({slot}) — configure NEXT_PUBLIC_ADSENSE_CLIENT_ID to activate
          </div>
        )}
      </aside>
    );
  }

  const handleClick = () => {
    const payload = JSON.stringify({ adId: ad.id });
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon('/api/ads/click', new Blob([payload], { type: 'application/json' }));
    } else {
      fetch('/api/ads/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  };

  const targetHref = ad.target_url || '#';
  const isSticky = slot === 'sticky_bottom';

  return (
    <aside
      aria-label={`Sponsored by ${ad.sponsor_name ?? 'Partner'}`}
      className={
        isSticky
          ? 'fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 py-2.5 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-950/95'
          : 'rounded-xl border border-emerald-900/10 bg-emerald-50/40 p-3.5 transition-colors hover:bg-emerald-50/70 dark:border-emerald-500/20 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/35'
      }
    >
      <div className={isSticky ? 'mx-auto flex max-w-3xl items-center justify-between gap-3' : 'flex items-center justify-between gap-3'}>
        <div className="flex min-w-0 items-center gap-3">
          {ad.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ad.image_url}
              alt={ad.sponsor_name ?? 'Sponsor'}
              className="h-11 w-11 shrink-0 rounded-lg object-cover bg-slate-100 dark:bg-slate-800"
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                Sponsored
              </span>
              {ad.sponsor_name && (
                <span className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                  {ad.sponsor_name}
                </span>
              )}
            </div>
            {ad.headline && (
              <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {ad.headline}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href={targetHref}
            target="_blank"
            rel="sponsored noopener noreferrer"
            onClick={handleClick}
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {ad.cta_label || 'Learn More'}
          </a>
          {isSticky && (
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss sponsored banner"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              ✕
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
