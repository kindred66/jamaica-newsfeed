import { normalizeImageUrl, normalizeVideoUrl } from '../lib/image';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const VIDEO_IFRAME_RE =
  /(?:youtube\.com\/embed|youtube-nocookie\.com\/embed|youtu\.be|player\.vimeo\.com|vimeo\.com\/video|facebook\.com\/plugins\/video)/i;

function pickLargestFromSrcset(srcset: string | null): string | null {
  if (!srcset) return null;
  let bestUrl: string | null = null;
  let bestScore = -1;
  for (const part of srcset.split(',')) {
    const tokens = part.trim().split(/\s+/);
    const url = tokens[0];
    if (!url) continue;
    const descriptor = tokens[1] ?? '';
    const wMatch = descriptor.match(/^(\d+)w$/i);
    const xMatch = descriptor.match(/^(\d+(?:\.\d+)?)x$/i);
    const score = wMatch ? Number(wMatch[1]) : xMatch ? Number(xMatch[1]) * 1000 : 1;
    if (score > bestScore) {
      bestScore = score;
      bestUrl = url;
    }
  }
  return bestUrl;
}

function extractImgCandidate(el: Element): string | null {
  const wAttr = Number(el.getAttribute('width') ?? '0');
  const hAttr = Number(el.getAttribute('height') ?? '0');
  if ((wAttr > 0 && wAttr < 250) || (hAttr > 0 && hAttr < 250)) return null;

  const style = el.getAttribute('style') ?? '';
  const smushW = style.match(/--smush-placeholder-width:\s*(\d+)px/i);
  if (smushW && Number(smushW[1]) > 0 && Number(smushW[1]) < 250) return null;

  return (
    pickLargestFromSrcset(el.getAttribute('data-srcset') || el.getAttribute('srcset')) ||
    el.getAttribute('data-original') ||
    el.getAttribute('data-lazy-src') ||
    el.getAttribute('data-src') ||
    el.getAttribute('src')
  );
}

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

export interface ArticleMedia {
  imageUrl: string | null;
  videoUrl: string | null;
  status?: number;
  reason?: string;
}

/**
 * Fallback HTML fetch: fetches canonical_url with a full browser User-Agent (6s timeout)
 * and extracts images in priority order:
 * 1. og:image / og:image:secure_url / twitter:image
 * 2. JSON-LD "image"
 * 3. img.wp-post-image / .featured-image img
 * 4. <article> / .entry-content / .post-content / <main> img
 * 5. /wp-content/uploads/ img
 * Checks data-src, data-lazy-src, data-original, srcset, and src.
 */
export async function fetchArticleMedia(
  articleUrl: string,
  timeoutMs = 6_000,
): Promise<ArticleMedia> {
  try {
    const res = await fetch(articleUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { imageUrl: null, videoUrl: null, status: res.status, reason: `HTTP ${res.status}` };
    const ct = res.headers.get('Content-Type') ?? '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) {
      return { imageUrl: null, videoUrl: null, status: res.status, reason: `Non-HTML (${ct || 'unknown'})` };
    }

    let ogImage: string | null = null;
    let ogSecureImage: string | null = null;
    let twitterImage: string | null = null;
    let featuredImg: string | null = null;
    let articleImg: string | null = null;

    let ogVideo: string | null = null;
    let ogVideoUrl: string | null = null;
    let twitterPlayer: string | null = null;
    let iframeVideo: string | null = null;

    const jsonLdBlocks: string[] = [];
    let ldBuf: string | null = null;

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
          } else if ((prop === 'og:video' || prop === 'og:video:secure_url') && !ogVideo) {
            ogVideo = content;
          } else if (prop === 'og:video:url' && !ogVideoUrl) {
            ogVideoUrl = content;
          } else if (prop === 'twitter:player' && !twitterPlayer) {
            twitterPlayer = content;
          }
        },
      })
      .on('iframe', {
        element(el) {
          if (iframeVideo) return;
          const src = el.getAttribute('data-src') || el.getAttribute('src');
          if (src && VIDEO_IFRAME_RE.test(src)) iframeVideo = src;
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
      .on('img.wp-post-image, .featured-image img, figure img, .news-detail img', {
        element(el) {
          if (featuredImg) return;
          const s = extractImgCandidate(el);
          if (s) featuredImg = s;
        },
      })
      .on('article img, main img, .entry-content img, .post-content img, .content img', {
        element(el) {
          if (articleImg) return;
          const s = extractImgCandidate(el);
          if (s) articleImg = s;
        },
      });

    await rewriter.transform(res).text();
    const base = res.url || articleUrl;

    const imageUrl =
      normalizeImageUrl(ogImage, base) ??
      normalizeImageUrl(ogSecureImage, base) ??
      normalizeImageUrl(twitterImage, base) ??
      extractJsonLdImageUrl(jsonLdBlocks, base) ??
      normalizeImageUrl(featuredImg, base) ??
      normalizeImageUrl(articleImg, base);

    const videoUrl =
      normalizeVideoUrl(iframeVideo, base) ??
      normalizeVideoUrl(ogVideo, base) ??
      normalizeVideoUrl(ogVideoUrl, base) ??
      normalizeVideoUrl(twitterPlayer, base);

    return {
      imageUrl,
      videoUrl,
      status: res.status,
      reason: imageUrl ? undefined : 'No matching image found in HTML',
    };
  } catch (err) {
    return {
      imageUrl: null,
      videoUrl: null,
      reason: (err as Error).message || 'Fetch error',
    };
  }
}

export async function fetchOgImage(articleUrl: string, timeoutMs = 6_000): Promise<string | null> {
  const { imageUrl } = await fetchArticleMedia(articleUrl, timeoutMs);
  return imageUrl;
}
