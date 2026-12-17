const JUNK_IMAGE_RE =
  /(?:avatar|favicon|logo|placeholder|pixel|1x1|spacer|emoji|gravatar|badge|spinner|loading|themes\/[^/]+\/img)/i;

/**
 * Normalize an extracted image URL against a base/article URL and filter out
 * data URIs, SVGs, and obvious junk placeholders.
 */
export function normalizeImageUrl(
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

  const href = resolved.href;
  if (/\.(?:svg|ico)(?:\?|$)/i.test(href) || JUNK_IMAGE_RE.test(href)) return null;
  return href;
}
