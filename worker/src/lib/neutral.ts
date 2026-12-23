import { fingerprint, similarity } from './similarity';
import {
  fixCommonTextGlitches,
  isDuplicateOfTitle,
  isFilenameSummary,
  truncateAtWordBoundary,
} from './text';

const OUTLET_NAMES =
  'Jamaica Observer|Observer|Nationwide 90 ?FM|Nationwide News(?:net)?|Nationwide|CVM ?TV|CVM|TVJ|Television Jamaica|JIS|Jamaica Information Service|Western Mirror|RJR(?: News)?|Radio Jamaica(?: News)?|Gleaner|Loop(?: Jamaica| News)?';

const PREFIX = /^\s*(?:breaking(?: news)?|watch|video|photos?|gallery|update[d]?|exclusive|just in|listen|live|developing|audio|opinion|editorial|sponsored)\s*[:|\-\u2013\u2014!]+\s*/i;
const SUFFIX = new RegExp(`\\s*(?:[|\\-\\u2013\\u2014:]\\s*)(?:${OUTLET_NAMES})\\s*$`, 'i');
const LEADING_EXCLAMATION = /^\s*(?:[\w\u2019']+\s+){0,3}[\w\u2019']+!\s+(?=[A-Z])/; // "It's on! Damion..."
const SOURCE_ATTRIBUTION = new RegExp(`^\\s*(?:${OUTLET_NAMES})\\s*(?:understands|learns|reports|has learnt|has learned)\\s+(?:that\\s+)?`, 'i');

/** Loaded verbs -> neutral verbs. Ordered; first match wins per phrase. */
const LOADED_VERBS: Array<[RegExp, string]> = [
  [/\b(?:slams|blasts|rips into|rips|lashes out at|tears into|hammers|torches|skewers)\b/gi, 'criticises'],
  [/\b(?:slammed|blasted|ripped into|lashed out at|tore into|hammered|torched)\b/gi, 'criticised'],
  [/\b(?:destroys|demolishes|obliterates)\b(?=\s+[A-Z])/g, 'disputes'],
  [/\b(?:clap(?:s|ped)? back at)\b/gi, 'responds to'],
];

const SENSATIONAL = /\b(?:shocking(?:ly)?|horrific|horrifying|horror|bombshell|explosive|stunning|jaw-dropping|outrageous|chilling|brutal(?:ly)?|terrifying|must-see|unbelievable|insane)\s+/gi;

function isMostlyUppercase(text: string): boolean {
  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length < 8) return false;
  const upper = letters.replace(/[^A-Z]/g, '').length;
  return upper / letters.length > 0.7;
}

function toSentenceCase(text: string): string {
  const lower = text.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** Strip outlet framing (labels, outlet names, loaded verbs, sensational adjectives, shouting). */
export function neutralizeHeadline(raw: string): string {
  let h = raw.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) h = h.replace(PREFIX, '');
  h = h.replace(SUFFIX, '');
  h = h.replace(SOURCE_ATTRIBUTION, '');
  h = h.replace(LEADING_EXCLAMATION, '');
  for (const [re, replacement] of LOADED_VERBS) h = h.replace(re, replacement);
  h = h.replace(SENSATIONAL, '');
  h = h.replace(/!+/g, '').replace(/\?{2,}/g, '?').replace(/\.{2,}$/, '');
  h = h.replace(/^["\u201C\u201D']+|["\u201C\u201D']+$/g, '');
  if (isMostlyUppercase(h)) h = toSentenceCase(h);
  h = fixCommonTextGlitches(h);
  h = h.replace(/\s+([,.;:?])/g, '$1').replace(/\s+/g, ' ').trim();
  if (h.length > 0) h = h.charAt(0).toUpperCase() + h.slice(1);
  return h || raw.trim();
}

/**
 * Choose the most representative headline in a cluster: the medoid (highest mean
 * similarity to all other headlines), so no single outlet's framing dominates.
 * Ties break toward the shorter, more factual headline.
 */
export function pickRepresentativeIndex(titles: string[]): number {
  if (titles.length <= 1) return 0;
  const fps = titles.map((t) => fingerprint(neutralizeHeadline(t)));
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < fps.length; i++) {
    let total = 0;
    for (let j = 0; j < fps.length; j++) {
      if (i !== j) total += similarity(fps[i]!, fps[j]!);
    }
    const mean = total / (fps.length - 1);
    const better =
      mean > bestScore + 1e-9 ||
      (Math.abs(mean - bestScore) <= 1e-9 && (titles[i]?.length ?? 0) < (titles[bestIdx]?.length ?? 0));
    if (better) {
      bestIdx = i;
      bestScore = mean;
    }
  }
  return bestIdx;
}

export function neutralHeadlineFor(titles: string[]): string {
  const idx = pickRepresentativeIndex(titles);
  return neutralizeHeadline(titles[idx] ?? titles[0] ?? '');
}

/** First one or two sentences of a snippet, capped at ~280 chars without mid-word cuts. */
export function neutralSummaryFrom(snippet: string | null, headline?: string | null): string | null {
  if (!snippet || isFilenameSummary(snippet)) return null;
  const cleaned = fixCommonTextGlitches(snippet)
    .replace(/!+/g, '.')
    .replace(SENSATIONAL, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  if (headline && isDuplicateOfTitle(headline, cleaned)) return null;
  return truncateAtWordBoundary(cleaned, 280);
}
