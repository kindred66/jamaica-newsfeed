'use client';

import { useState } from 'react';

interface ArticleThumbnailProps {
  src: string | null;
  category?: string;
  sourceLabel?: string;
  variant?: 'card' | 'trending';
}

export function ArticleThumbnail({
  src,
  variant = 'card',
}: ArticleThumbnailProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return null;

  const sizeClass =
    variant === 'trending'
      ? 'mb-3 h-32 w-full rounded-2xl'
      : 'h-20 w-20 shrink-0 rounded-2xl sm:h-24 sm:w-24';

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
