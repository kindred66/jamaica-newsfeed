'use client';

import { useState } from 'react';
import { getOrgLogo } from '@/lib/orgLogos';

interface ArticleThumbnailProps {
  src: string | null;
  sourceSlug?: string;
  sourceLabel?: string;
  articleUrl?: string;
  variant?: 'card' | 'trending';
}

export function ArticleThumbnail({
  src,
  sourceSlug,
  sourceLabel,
  articleUrl,
  variant = 'card',
}: ArticleThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const sizeClass =
    variant === 'trending'
      ? 'mb-3 h-32 w-full rounded-2xl'
      : 'h-20 w-20 shrink-0 rounded-2xl sm:h-24 sm:w-24';

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} bg-white/[0.06] object-cover ring-1 ring-white/10`}
      />
    );
  }

  const { logoUrl, shortLabel, isFullLogo } = getOrgLogo(sourceSlug, articleUrl, sourceLabel);
  const label = sourceLabel || shortLabel;

  if (isFullLogo && logoUrl && !logoFailed) {
    return (
      <div
        aria-hidden="true"
        className={`${sizeClass} flex items-center justify-center overflow-hidden bg-white p-2 ring-1 ring-white/15`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl}
          alt=""
          loading="lazy"
          onError={() => setLogoFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} flex flex-col items-center justify-center gap-1.5 overflow-hidden bg-gradient-to-br from-[#009B3A]/20 via-[#0d1410] to-[#FED100]/15 p-2 text-center ring-1 ring-white/10`}
    >
      {logoUrl && !logoFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className="h-9 w-9 rounded-xl bg-white/95 p-1 object-contain shadow-xs sm:h-10 sm:w-10"
        />
      ) : (
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-black/40 text-xs font-black text-[#FED100] ring-1 ring-[#FED100]/30">
          {label.slice(0, 3).toUpperCase()}
        </span>
      )}
      <span className="line-clamp-1 max-w-full text-[9px] font-bold uppercase tracking-wider text-zinc-200">
        {label}
      </span>
    </div>
  );
}
