import { USER_AGENT } from './http';

const SKIP_IMG = /1x1|pixel|spacer|emoji|gravatar|logo|icon|flag|avatar|badge|spinner|loading|themes\/[^/]+\/img/i;

/**
 * Lightweight streaming Open Graph / Twitter image extractor for articles
 * whose RSS feed or HTML listing didn't include a thumbnail.
 * Falls back to the first content image inside <article> / <main> or /wp-content/uploads/.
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
    let articleImg: string | null = null;
    let uploadImg: string | null = null;

    const pickSrc = (el: Element): string | null => {
      const raw =
        el.getAttribute('data-lazy-src') ||
        el.getAttribute('data-src') ||
        el.getAttribute('src');
      if (!raw) return null;
      const s = raw.trim();
      if (!s || s.startsWith('data:') || SKIP_IMG.test(s)) return null;
      if (/\.(?:svg|ico)(?:\?|$)/i.test(s)) return null;
      return s;
    };

    const rewriter = new HTMLRewriter()
      .on('meta', {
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
      })
      .on('article img, main img, .entry-content img, .post-content img', {
        element(el) {
          if (articleImg) return;
          const s = pickSrc(el);
          if (s) articleImg = s;
        },
      })
      .on('img', {
        element(el) {
          if (uploadImg) return;
          const s = pickSrc(el);
          if (s && /\/wp-content\/uploads\//i.test(s)) uploadImg = s;
        },
      });

    await rewriter.transform(res).text();
    const raw = ogImage ?? twitterImage ?? articleImg ?? uploadImg;
    if (!raw) return null;
    const resolved = new URL(raw, res.url || articleUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    return resolved.toString();
  } catch {
    return null;
  }
}
