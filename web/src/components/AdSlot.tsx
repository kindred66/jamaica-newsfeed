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
        className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-3.5 backdrop-blur-md"
      >
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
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
          <div className="flex min-h-[68px] items-center justify-center rounded-2xl border border-dashed border-white/10 text-xs text-zinc-500">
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
          ? 'fixed inset-x-0 bottom-[76px] z-30 mx-auto max-w-2xl px-4'
          : 'rounded-3xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/[0.08] to-amber-500/[0.06] p-4 backdrop-blur-md transition hover:border-emerald-500/35'
      }
    >
      <div
        className={
          isSticky
            ? 'flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#12131a]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-xl'
            : 'flex items-center justify-between gap-3'
        }
      >
        <div className="flex min-w-0 items-center gap-3">
          {ad.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ad.image_url}
              alt={ad.sponsor_name ?? 'Sponsor'}
              className="h-11 w-11 shrink-0 rounded-xl bg-white/10 object-cover"
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-300">
                Sponsored
              </span>
              {ad.sponsor_name && (
                <span className="truncate text-xs font-medium text-zinc-400">
                  {ad.sponsor_name}
                </span>
              )}
            </div>
            {ad.headline && (
              <p className="mt-0.5 truncate text-sm font-semibold text-white">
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
            className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 shadow-sm transition hover:brightness-110"
          >
            {ad.cta_label || 'Learn More'}
          </a>
          {isSticky && (
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss sponsored banner"
              className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
