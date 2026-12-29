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

const MONTH_NAMES: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

/** Extract a verifiable date from URL path segments or explicit date text with a year. */
export function extractDateFromUrlOrText(url: string, title: string, snippet: string): string | null {
  const fullUrlDate = url.match(/\/(20\d{2})\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])(?:\/|$)/);
  if (fullUrlDate) {
    return `${fullUrlDate[1]}-${fullUrlDate[2]}-${fullUrlDate[3]}`;
  }

  const combinedText = `${title} ${snippet}`;
  const ymUrlDate = url.match(/\/(20\d{2})\/(0[1-9]|1[0-2])(?:\/|$)/);
  if (ymUrlDate) {
    const [, year, monthStr] = ymUrlDate;
    const monthNum = Number(monthStr);
    const mdMatch = combinedText.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})\b/i);
    if (mdMatch?.[1] && mdMatch[2] && MONTH_NAMES[mdMatch[1].toLowerCase()] === monthNum) {
      const day = Math.min(31, Math.max(1, Number(mdMatch[2]))).toString().padStart(2, '0');
      return `${year}-${monthStr}-${day}`;
    }
    return `${year}-${monthStr}-01`;
  }

  const isoMatch = combinedText.match(/\b(20\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))\b/);
  if (isoMatch?.[1]) return isoMatch[1];

  const mdyMatch = combinedText.match(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+20\d{2}\b/i);
  if (mdyMatch) return mdyMatch[0];

  const dmyMatch = combinedText.match(/\b\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+20\d{2}\b/i);
  if (dmyMatch) return dmyMatch[0];

  return null;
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
  let inArticleTime = false;
  let articleTimeText = '';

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
    .on('article time, article .entry-date, article .post-date, article .published', {
      element(el) {
        if (!currentArticle || currentArticle.time) return;
        const dt = el.getAttribute('datetime');
        if (dt) {
          currentArticle.time = dt;
          return;
        }
        inArticleTime = true;
        articleTimeText = '';
        const owner = currentArticle;
        el.onEndTag(() => {
          inArticleTime = false;
          if (!owner.time && articleTimeText.trim()) {
            owner.time = articleTimeText.trim();
          }
          articleTimeText = '';
        });
      },
      text(chunk) {
        if (inArticleTime && articleTimeText.length < 80) {
          articleTimeText += chunk.text;
        }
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
    const snippet = d.snippet.trim() || null;
    const publishedRaw = d.time?.trim() || extractDateFromUrlOrText(url.toString(), title, snippet ?? '');
    push({
      title,
      url: url.toString(),
      snippet,
      imageUrl: d.imageUrl,
      publishedRaw,
      feedCategories: [],
    });
  }
  return items;
}
