const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201D', ldquo: '\u201C',
  ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', eacute: '\u00E9', copy: '\u00A9',
};

export function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

export function stripHtml(input: string): string {
  return decodeEntities(
    input
      .replace(/<(script|style|noscript|iframe)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|div|li|h\d)>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fix known upstream/AI typos such as "Christmas" -> "Christians" in holiday/shopping
 * contexts and "Jamaica Fire Bridge" -> "Jamaica Fire Brigade".
 */
export function fixCommonTextGlitches(input: string): string {
  return input
    .replace(
      /\bChristians(?=\s+(?:toys?|shopping|season|day|eve|gifts?|lights?|trees?|dinner|hams?|cheer|spirit|celebrations?|holidays?|market|open|traditions?|songs?|music|carols?|wish\s+list)\b)/gi,
      'Christmas',
    )
    .replace(/\b(unsafe|merry|happy|festive)\s+Christians\b/gi, '$1 Christmas')
    .replace(/\bJamaica\s+Fire\s+Bridge\b/gi, 'Jamaica Fire Brigade');
}

/** Generic "KINGSTON, Jamaica —" dateline carries no location signal. */
const GENERIC_DATELINE = /^\s*KINGSTON,\s*Jamaica\s*[\u2014\u2013-]+\s*/i;
const WP_BOILERPLATE = /\s*The post .{1,300}? appeared first on .{1,120}?\.?\s*$/i;
const FILENAME_SUMMARY_RE =
  /(?:^|\s)(?:PR_\s*[A-Za-z0-9_-]*|[A-Za-z0-9_-]+_Updated(?:_[A-Za-z0-9-]+)?|[A-Za-z0-9_.-]+\.pdf)(?:\s|$)/i;
const YT_BOILERPLATE_RE = /^this is the official youtube channel\b/i;

export function isFilenameSummary(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (FILENAME_SUMMARY_RE.test(t) || YT_BOILERPLATE_RE.test(t)) return true;
  if (!/\s/.test(t) && /_/.test(t) && t.length >= 6) return true;
  return false;
}

const ABBREVIATIONS_RE =
  /\b(?:St|Mr|Mrs|Ms|Dr|Prof|Rev|Hon|Sgt|Cpl|Pvt|Col|Lt|Gen|Supt|Asst|No|Vs|Jr|Sr|Inc|Ltd|Corp|Gov|Dept|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec|a\.m|p\.m|U\.S|U\.K|J\.I\.S|e\.g|i\.e)\./gi;

/** Split text into sentences without breaking on abbreviations like "St.", "a.m.", or "Dr.". */
export function splitSentences(text: string): string[] {
  const PLACEHOLDER = '\u0000';
  const masked = text
    .replace(ABBREVIATIONS_RE, (m) => m.replaceAll('.', PLACEHOLDER))
    .replace(/\b([A-Za-z])\.(?=[A-Za-z](?:\.|\s|$))/g, `$1${PLACEHOLDER}`);
  return masked
    .split(/(?<=[.!?])\s+/)
    .map((p) => p.replaceAll(PLACEHOLDER, '.').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * Truncate text cleanly at a sentence or word boundary (never mid-word).
 * Appends `…` only when truncated mid-sentence after a complete word.
 */
export function truncateAtWordBoundary(input: string, maxLength = 280): string {
  const text = input.replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;

  const sentences = splitSentences(text);
  let complete = '';
  for (const s of sentences) {
    const candidate = complete ? `${complete} ${s}` : s;
    if (candidate.length <= maxLength && /[.!?]$/.test(s)) {
      complete = candidate;
    } else {
      break;
    }
  }
  if (complete.length >= Math.min(80, maxLength * 0.45)) {
    return complete;
  }

  const slice = text.slice(0, maxLength);
  const lastSpace = slice.lastIndexOf(' ');
  const boundary = lastSpace > 20 ? slice.slice(0, lastSpace) : slice;
  return `${boundary.replace(/[\s,.;:\u2014\u2013-]+$/, '')}\u2026`;
}

function normalizeForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Returns true if `snippet` is identical or >85% similar to `title`. */
export function isDuplicateOfTitle(title: string, snippet: string | null | undefined): boolean {
  if (!snippet) return false;
  const a = normalizeForCompare(title);
  const b = normalizeForCompare(snippet);
  if (!a || !b) return false;
  if (a === b) return true;
  if (b.startsWith(a) && b.length - a.length <= 15) return true;

  const tokensA = new Set(a.split(' ').filter((t) => t.length > 1));
  const tokensB = new Set(b.split(' ').filter((t) => t.length > 1));
  if (tokensA.size === 0 || tokensB.size === 0) return false;

  let shared = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) shared++;
  }
  const jaccard = shared / (tokensA.size + tokensB.size - shared);
  const overlap = shared / Math.min(tokensA.size, tokensB.size);
  return jaccard > 0.85 || (overlap >= 0.9 && tokensB.size <= tokensA.size + 3);
}

export function cleanSnippet(
  input: string | null | undefined,
  maxLength = 300,
  title?: string,
): string | null {
  if (!input) return null;
  let text = fixCommonTextGlitches(
    stripHtml(input).replace(WP_BOILERPLATE, '').replace(GENERIC_DATELINE, ''),
  );
  text = text.replace(/\s*\[(?:\u2026|\.\.\.)\]\s*$/, '\u2026').trim();
  if (!text || isFilenameSummary(text)) return null;
  if (title && isDuplicateOfTitle(title, text)) return null;
  return truncateAtWordBoundary(text, maxLength);
}

export function cleanTitle(input: string): string {
  return fixCommonTextGlitches(stripHtml(input)).replace(/\s+/g, ' ').trim();
}

const DATE_ONLY_TITLE =
  /^(?:(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday),?\s+)?(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+\d{1,2},?\s+\d{4}$|^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/i;
const PAGE_TWO_TITLE = /^page\s+(?:2|two)\b/i;
const GENERIC_NON_NEWS_TITLE = /\b(?:super\s*lotto|lotto\s*results?|cash\s*pot|pick\s*[234]|lucky\s*5)\b/i;
const WP_DEFAULT_TITLE = /^(?:hello\s+world!?|sample\s+page|test(?:\s+post)?)$/i;
const WP_DEFAULT_SNIPPET = /welcome to wordpress\.\s*this is your first post/i;

/** Returns true for date-only headlines, Page 2 headers, WP defaults, or non-news lotto draws. */
export function isJunkHeadline(title: string, snippet?: string | null): boolean {
  const t = title.trim();
  if (!t) return true;
  if (
    DATE_ONLY_TITLE.test(t) ||
    PAGE_TWO_TITLE.test(t) ||
    GENERIC_NON_NEWS_TITLE.test(t) ||
    WP_DEFAULT_TITLE.test(t)
  ) {
    return true;
  }
  if (snippet && WP_DEFAULT_SNIPPET.test(snippet)) return true;
  return false;
}

const PROMO_VIDEO_RE =
  /\b(?:promo|sponsored|ad|commercial|furniture|sale|giveaway|contest|discount|shop now|call now|visit us|pt\.?\s*[12]|full show|the week that was)\b/i;

/** Returns true for promotional/ad/talk-show video uploads that should never enter the feed. */
export function isPromotionalVideo(title: string, snippet: string | null): boolean {
  return PROMO_VIDEO_RE.test(title) || (snippet ? PROMO_VIDEO_RE.test(snippet) : false);
}
