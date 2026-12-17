'use client';

import { useState } from 'react';

interface ArticleThumbnailProps {
  src: string | null;
  category: string;
  sourceLabel?: string;
  hasVideo?: boolean;
  variant?: 'card' | 'trending';
}

export function ArticleThumbnail({
  src,
  category,
  sourceLabel,
  hasVideo = false,
  variant = 'card',
}: ArticleThumbnailProps) {
  const [failed, setFailed] = useState(false);

  const sizeClass =
    variant === 'trending'
      ? 'mb-3 h-32 w-full rounded-2xl'
      : 'h-20 w-20 shrink-0 rounded-2xl sm:h-24 sm:w-24';

  const playOverlay = hasVideo ? (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-[#FED100] ring-1 ring-white/25 backdrop-blur-xs">
        <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" fill="currentColor">
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>
    </div>
  ) : null;

  if (src && !failed) {
    return (
      <div className={`relative overflow-hidden ${sizeClass}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full bg-white/[0.06] object-cover ring-1 ring-white/10"
        />
        {playOverlay}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#009B3A]/25 via-[#0b140f] to-[#FED100]/20 p-2 text-center ring-1 ring-white/10`}
    >
      <div className="mb-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/35 text-[#FED100] ring-1 ring-[#FED100]/30">
        {hasVideo ? (
          <svg viewBox="0 0 24 24" className="ml-0.5 h-3.5 w-3.5" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"
            />
          </svg>
        )}
      </div>
      <span className="line-clamp-1 text-[9px] font-bold uppercase tracking-wider text-zinc-200">
        {sourceLabel || category}
      </span>
    </div>
  );
}
