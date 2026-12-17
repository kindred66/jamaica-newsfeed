import { USER_AGENT } from './http';

/**
 * Lightweight streaming Open Graph / Twitter image extractor for articles
 * whose RSS feed or HTML listing didn't include a thumbnail.
 */
export async function fetchOgImage(articleUrl: string, timeoutMs = 5_000): Promise<string | null> {
  try {
    const res = await fetch(articleUrl, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const ct = res.headers.get('Content-Type') ?? '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return null;

    let ogImage: string | null = null;
    let twitterImage: string | null = null;

    const rewriter = new HTMLRewriter().on('meta', {
      element(el) {
        const prop = (el.getAttribute('property') ?? el.getAttribute('name') ?? '').toLowerCase();
        const content = el.getAttribute('content')?.trim();
        if (!content || content.startsWith('data:')) return;
        if (prop === 'og:image' || prop === 'og:image:secure_url') {
          if (!ogImage) ogImage = content;
        } else if (prop === 'twitter:image' || prop === 'twitter:image:src') {
          if (!twitterImage) twitterImage = content;
        }
      },
    });

    await rewriter.transform(res).text();
    const raw = ogImage ?? twitterImage;
    if (!raw) return null;
    const resolved = new URL(raw, res.url || articleUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    return resolved.toString();
  } catch {
    return null;
  }
}
