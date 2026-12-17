import type { RawItem } from '../types';
import { cleanTitle } from '../lib/text';

interface Draft {
  title: string;
  href: string | null;
  time: string | null;
  snippet: string;
  imageUrl: string | null;
  fromArticle: boolean;
}

const NON_ARTICLE_PATH = /\/(?:category|categories|tag|tags|author|page|search|about|contact|privacy|terms|live|watch-live|schedule|shows?)(?:\/|$)/i;

function sameSite(href: string, base: URL): URL | null {
  try {
    const u = new URL(href, base);
    const strip = (h: string) => h.replace(/^www\./, '');
    if (strip(u.hostname) !== strip(base.hostname)) return null;
    if (u.pathname === '/' || NON_ARTICLE_PATH.test(u.pathname)) return null;
    return u;
  } catch {
    return null;
  }
}

function extractJsonLdImage(raw: unknown, base: URL): string | null {
  const pick = (v: unknown): string | null => {
    if (typeof v === 'string' && v.trim()) {
      try {
        return new URL(v.trim(), base).toString();
      } catch {
        return null;
      }
    }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const url = (v as Record<string, unknown>).url;
      if (typeof url === 'string') return pick(url);
    }
    return null;
  };
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const found = pick(entry);
      if (found) return found;
    }
    return null;
  }
  return pick(raw);
}

/** Extract NewsArticle-like entries from JSON-LD blocks (including ItemList / @graph). */
export function extractJsonLdItems(blocks: string[], base: URL): RawItem[] {
  const out: RawItem[] = [];
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    const obj = node as Record<string, unknown>;
    const type = ([] as unknown[]).concat(obj['@type'] ?? []).map(String);
    if (type.some((t) => /^(News)?Article$|^ReportageNewsArticle$|^BlogPosting$/.test(t))) {
      const headline = typeof obj.headline === 'string' ? obj.headline : typeof obj.name === 'string' ? obj.name : '';
      const rawUrl =
        typeof obj.url === 'string'
          ? obj.url
          : typeof obj.mainEntityOfPage === 'string'
            ? obj.mainEntityOfPage
            : ((obj.mainEntityOfPage as Record<string, unknown> | undefined)?.['@id'] as string | undefined);
      const url = rawUrl ? sameSite(rawUrl, base) : null;
      if (headline && url) {
        out.push({
          title: cleanTitle(headline),
          url: url.toString(),
          snippet: typeof obj.description === 'string' ? obj.description : null,
          imageUrl: extractJsonLdImage(obj.image ?? obj.thumbnailUrl, base),
          publishedRaw: typeof obj.datePublished === 'string' ? obj.datePublished : null,
          feedCategories: typeof obj.articleSection === 'string' ? [obj.articleSection] : [],
        });
      }
    }
    if (obj['@graph']) visit(obj['@graph']);
    if (obj.itemListElement) visit(obj.itemListElement);
    if (obj.item) visit(obj.item);
  };
  for (const block of blocks) {
    try {
      visit(JSON.parse(block));
    } catch {
      // Malformed JSON-LD is common; ignore the block.
    }
  }
  return out;
}

/**
 * Scrape headline links from a news homepage using Cloudflare's streaming HTMLRewriter.
 * Strategy (best signal first): JSON-LD articles, <article> cards, then h2/h3 headline links.
 */
export async function scrapeHtml(
  html: string,
  pageUrl: string,
  opts?: { allowShortTitles?: boolean },
): Promise<RawItem[]> {
  const base = new URL(pageUrl);
  const drafts: Draft[] = [];
  const jsonLd: string[] = [];
  let jsonBuffer: string | null = null;

  let currentArticle: Draft | null = null;
  let currentHeadingLink: Draft | null = null;
  let inArticleParagraph = false;

  const rewriter = new HTMLRewriter()
    .on('script[type="application/ld+json"]', {
      element(el) {
        jsonBuffer = '';
        el.onEndTag(() => {
          if (jsonBuffer) jsonLd.push(jsonBuffer);
          jsonBuffer = null;
        });
      },
      text(chunk) {
        if (jsonBuffer !== null) jsonBuffer += chunk.text;
      },
    })
    .on('article', {
      element(el) {
        const draft: Draft = { title: '', href: null, time: null, snippet: '', imageUrl: null, fromArticle: true };
        currentArticle = draft;
        el.onEndTag(() => {
          if (draft.href && draft.title) drafts.push(draft);
          if (currentArticle === draft) currentArticle = null;
        });
      },
    })
    .on('article img', {
      element(el) {
        if (!currentArticle || currentArticle.imageUrl) return;
        const src =
          el.getAttribute('data-lazy-src') ||
          el.getAttribute('data-src') ||
          el.getAttribute('src');
        if (!src || src.startsWith('data:') || /1x1|pixel|spacer|emoji|gravatar/i.test(src)) return;
        try {
          currentArticle.imageUrl = new URL(src.trim(), base).toString();
        } catch {
          // ignore malformed image URL
        }
      },
    })
    .on('article time', {
      element(el) {
        if (currentArticle && !currentArticle.time) currentArticle.time = el.getAttribute('datetime');
      },
    })
    .on('article p', {
      element(el) {
        if (!currentArticle || currentArticle.snippet) return;
        inArticleParagraph = true;
        el.onEndTag(() => {
          inArticleParagraph = false;
        });
      },
      text(chunk) {
        if (inArticleParagraph && currentArticle && currentArticle.snippet.length < 400) {
          currentArticle.snippet += chunk.text;
        }
      },
    })
    .on('h1 a[href], h2 a[href], h3 a[href], h4 a[href]', {
      element(el) {
        const href = el.getAttribute('href');
        let owner: Draft;
        let standalone = false;
        if (currentArticle && !currentArticle.href) {
          currentArticle.href = href;
          owner = currentArticle;
        } else if (!currentArticle) {
          owner = { title: '', href, time: null, snippet: '', imageUrl: null, fromArticle: false };
          standalone = true;
        } else {
          return; // secondary heading link inside an already-resolved article card
        }
        currentHeadingLink = owner;
        // Only one end-tag handler per element, so do all cleanup here.
        el.onEndTag(() => {
          if (standalone && owner.href && owner.title) drafts.push(owner);
          if (currentHeadingLink === owner) currentHeadingLink = null;
        });
      },
      text(chunk) {
        if (currentHeadingLink && currentHeadingLink.title.length < 300) currentHeadingLink.title += chunk.text;
      },
    });

  await rewriter.transform(new Response(html, { headers: { 'Content-Type': 'text/html' } })).text();

  const seen = new Set<string>();
  const items: RawItem[] = [];
  const push = (item: RawItem) => {
    const key = item.url.replace(/[?#].*$/, '').replace(/\/+$/, '');
    if (seen.has(key)) return;
    seen.add(key);
    items.push(item);
  };

  for (const item of extractJsonLdItems(jsonLd, base)) push(item);

  // Prefer <article> cards (they carry time + snippet) over bare heading links.
  drafts.sort((a, b) => Number(b.fromArticle) - Number(a.fromArticle));
  const minLen = opts?.allowShortTitles ? 6 : 20;
  const minWords = opts?.allowShortTitles ? 2 : 4;
  for (const d of drafts) {
    const title = cleanTitle(d.title);
    const url = d.href ? sameSite(d.href, base) : null;
    if (!url || title.length < minLen || title.split(' ').length < minWords) continue;
    push({
      title,
      url: url.toString(),
      snippet: d.snippet.trim() || null,
      imageUrl: d.imageUrl,
      publishedRaw: d.time,
      feedCategories: [],
    });
  }
  return items;
}
