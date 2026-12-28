const JUNK_IMAGE_RE =
  /(?:muckrack|avatar|favicon|logo|placeholder|pixel|1x1|spacer|emoji|gravatar|badge|spinner|loading|themes\/[^/]+\/img)/i;

/**
 * Normalize an extracted image URL against a base/article URL and filter out
 * data URIs, SVGs, and obvious junk placeholders.
 */
export function normalizeImageUrl(
  raw: string | null | undefined,
  baseUrl?: string,
): string | null {
  if (!raw) return null;
  let trimmed = raw.trim();
  while (/&amp;/i.test(trimmed)) {
    trimmed = trimmed.replace(/&amp;/gi, '&');
  }
  if (!trimmed || /^data:/i.test(trimmed)) return null;

  let resolved: URL;
  try {
    resolved = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
  } catch {
    return null;
  }

  if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
  if (resolved.protocol === 'http:') resolved.protocol = 'https:';

  const href = resolved.href;
  if (/\.(?:svg|ico)(?:\?|$)/i.test(href) || JUNK_IMAGE_RE.test(href)) return null;
  return href;
}

/**
 * Normalize a video URL (YouTube embed/watch/youtu.be, Vimeo, Facebook video, or direct MP4).
 * Converts YouTube embed URLs to clean watch URLs.
 */
export function normalizeVideoUrl(
  raw: string | null | undefined,
  baseUrl?: string,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /^data:/i.test(trimmed)) return null;

  let resolved: URL;
  try {
    resolved = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
  } catch {
    return null;
  }

  if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
  if (resolved.protocol === 'http:') resolved.protocol = 'https:';

  const host = resolved.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'm.youtube.com') {
    const embedMatch = resolved.pathname.match(/^\/embed\/([A-Za-z0-9_-]{6,})/);
    if (embedMatch?.[1]) return `https://www.youtube.com/watch?v=${embedMatch[1]}`;
    const shortsMatch = resolved.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{6,})/);
    if (shortsMatch?.[1]) return `https://www.youtube.com/watch?v=${shortsMatch[1]}`;
    const v = resolved.searchParams.get('v');
    if (v) return `https://www.youtube.com/watch?v=${v}`;
  }
  if (host === 'youtu.be') {
    const id = resolved.pathname.replace(/^\/+/, '').split('/')[0];
    if (id && id.length >= 6) return `https://www.youtube.com/watch?v=${id}`;
  }

  return resolved.href;
}
