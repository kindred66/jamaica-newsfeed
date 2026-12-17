import { normalizeImageUrl } from '../lib/image';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function extractJsonLdImageUrl(blocks: string[], baseUrl: string): string | null {
  const visit = (node: unknown): string | null => {
    if (!node) return null;
    if (typeof node === 'string') return normalizeImageUrl(node, baseUrl);
    if (Array.isArray(node)) {
      for (const item of node) {
        const hit = visit(item);
        if (hit) return hit;
      }
      return null;
    }
    if (typeof node === 'object') {
      const obj = node as Record<string, unknown>;
      if (obj.image) {
        const hit = visit(obj.image);
        if (hit) return hit;
      }
      if (typeof obj.url === 'string' && !obj['@type']) {
        const hit = normalizeImageUrl(obj.url, baseUrl);
        if (hit) return hit;
      }
      if (obj['@graph']) {
        const hit = visit(obj['@graph']);
        if (hit) return hit;
      }
    }
    return null;
  };

  for (const raw of blocks) {
    try {
      const hit = visit(JSON.parse(raw));
      if (hit) return hit;
    } catch {
      // ignore malformed JSON-LD
    }
  }
  return null;
}

/**
 * Fallback HTML fetch (Step 5): fetches canonical_url with a browser-like User-Agent
 * and extracts og:image, og:image:secure_url, twitter:image, JSON-LD "image",
 * or (last resort) first content <img> inside <article>/<main>//wp-content/uploads/.
 */
export async function fetchOgImage(articleUrl: string, timeoutMs = 4_000): Promise<string | null> {
  try {
    const res = await fetch(articleUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const ct = res.headers.get('Content-Type') ?? '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return null;

    let ogImage: string | null = null;
    let ogSecureImage: string | null = null;
    let twitterImage: string | null = null;
    let articleImg: string | null = null;
    let uploadImg: string | null = null;
    const jsonLdBlocks: string[] = [];
    let ldBuf: string | null = null;

    const pickSrc = (el: Element): string | null =>
      el.getAttribute('data-lazy-src') || el.getAttribute('data-src') || el.getAttribute('src');

    const rewriter = new HTMLRewriter()
      .on('meta', {
        element(el) {
          const prop = (el.getAttribute('property') ?? el.getAttribute('name') ?? '').toLowerCase();
          const content = el.getAttribute('content')?.trim();
          if (!content) return;
          if (prop === 'og:image' && !ogImage) ogImage = content;
          else if (prop === 'og:image:secure_url' && !ogSecureImage) ogSecureImage = content;
          else if ((prop === 'twitter:image' || prop === 'twitter:image:src') && !twitterImage) {
            twitterImage = content;
          }
        },
      })
      .on('script[type="application/ld+json"]', {
        element(el) {
          ldBuf = '';
          el.onEndTag(() => {
            if (ldBuf) jsonLdBlocks.push(ldBuf);
            ldBuf = null;
          });
        },
        text(chunk) {
          if (ldBuf !== null && ldBuf.length < 50_000) ldBuf += chunk.text;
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
    const base = res.url || articleUrl;

    return (
      normalizeImageUrl(ogImage, base) ??
      normalizeImageUrl(ogSecureImage, base) ??
      normalizeImageUrl(twitterImage, base) ??
      extractJsonLdImageUrl(jsonLdBlocks, base) ??
      normalizeImageUrl(articleImg, base) ??
      normalizeImageUrl(uploadImg, base)
    );
  } catch {
    return null;
  }
}
