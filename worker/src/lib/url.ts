const TRACKING_PARAM = /^(utm_[a-z0-9_]+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|mc_cid|mc_eid|igshid|_ga|_gl|yclid|twclid|ttclid|s_cid|cmpid|ocid)$/i;

/**
 * Clean a URL for display/linking: absolute, https-preferring, no fragment,
 * tracking params removed, remaining params sorted.
 */
export function canonicalizeUrl(raw: string, base?: string): string | null {
  let cleaned = raw.trim();
  while (/&amp;/i.test(cleaned)) {
    cleaned = cleaned.replace(/&amp;/gi, '&');
  }
  let url: URL;
  try {
    url = new URL(cleaned, base);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  url.hash = '';
  url.hostname = url.hostname.toLowerCase();
  url.pathname = url.pathname.replace(/%2e/gi, '.');
  if (url.protocol === 'http:') url.protocol = 'https:';
  if ((url.protocol === 'https:' && url.port === '443') || url.port === '80') url.port = '';

  const kept: [string, string][] = [];
  url.searchParams.forEach((value, key) => {
    if (!TRACKING_PARAM.test(key)) kept.push([key, value]);
  });
  kept.sort(([a], [b]) => a.localeCompare(b));
  url.search = '';
  for (const [k, v] of kept) url.searchParams.append(k, v);

  return url.toString();
}

/** Normalized identity key: ignores protocol, `www.` and trailing slashes. */
export function urlIdentityKey(canonical: string): string {
  const url = new URL(canonical);
  const host = url.hostname.replace(/^www\./, '');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  return `${host}${path}${url.search}`.toLowerCase();
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashUrl(canonical: string): Promise<string> {
  return sha256Hex(urlIdentityKey(canonical));
}
