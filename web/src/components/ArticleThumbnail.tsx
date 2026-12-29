'use client';

import { useState } from 'react';
import { getOrgLogo } from '@/lib/orgLogos';

interface ArticleThumbnailProps {
  src: string | null;
  alt?: string;
  sourceSlug?: string;
  sourceLabel?: string;
  articleUrl?: string;
  variant?: 'card' | 'trending' | 'wire';
  priority?: boolean;
}

export function ArticleThumbnail({
  src,
  alt = '',
  sourceSlug,
  sourceLabel,
  articleUrl,
  variant = 'card',
  priority = false,
}: ArticleThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const sizeClass =
    variant === 'trending'
      ? 'mb-3 h-32 w-full rounded-2xl'
      : variant === 'wire'
        ? 'h-14 w-14 shrink-0 rounded-xl'
        : 'h-20 w-20 shrink-0 rounded-2xl sm:h-24 sm:w-24';

  const imgDim = variant === 'trending' ? 280 : variant === 'wire' ? 56 : 96;

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={imgDim}
        height={variant === 'trending' ? 128 : imgDim}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} bg-white/[0.06] object-cover ring-1 ring-white/10`}
      />
    );
  }

  const { logoUrl, shortLabel } = getOrgLogo(sourceSlug, articleUrl, sourceLabel);
  const label = sourceLabel || shortLabel;

  const iconSize =
    variant === 'wire' ? 'h-7 w-7 rounded-lg p-1' : 'h-9 w-9 rounded-xl p-1.5 sm:h-10 sm:w-10';
  const iconPx = variant === 'wire' ? 28 : 40;

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} flex flex-col items-center justify-center gap-1 overflow-hidden bg-gradient-to-br from-[#009B3A]/20 via-[#0d1410] to-[#FED100]/15 p-1.5 text-center ring-1 ring-white/15`}
    >
      {logoUrl && !logoFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt=""
          width={iconPx}
          height={iconPx}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className={`${iconSize} bg-white/95 object-contain shadow-xs`}
        />
      ) : (
        <span
          className={`${iconSize} flex items-center justify-center bg-black/50 text-[10px] font-black text-[#FED100] ring-1 ring-[#FED100]/30`}
        >
          {label.slice(0, 3).toUpperCase()}
        </span>
      )}
      {variant !== 'wire' && (
        <span className="line-clamp-1 max-w-full text-[9px] font-bold uppercase tracking-wider text-zinc-200">
          {label}
        </span>
      )}
    </div>
  );
}
