const STOPWORDS = new Set(
  (
    'a an the and or but if of to in on at by for with from into onto over under about after before amid ' +
    'as is are was were be been being has have had do does did will would shall should can could may might ' +
    'this that these those it its he she they them his her their our we you i not no yes so than then ' +
    'says said say tells told new news update updates latest breaking watch video photos live report reports ' +
    'jamaica jamaican jamaicans ja jm also more up down out off just via while who what when where why how ' +
    'festive season holiday holidays tips precautionary ' +
    'mr mrs ms dr ' +
    'monday tuesday wednesday thursday friday saturday sunday mon tue wed thu fri sat sun ' +
    'january february march april may june july august september october november december ' +
    'jan feb mar apr jun jul aug sep sept oct nov dec 2024 2025 2026 2027 2028'
  ).split(/\s+/),
);

function stem(token: string): string {
  if (token.length > 5 && token.endsWith('ing')) return token.slice(0, -3);
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.length > 4 && token.endsWith('ed')) return token.slice(0, -2);
  if (token.length > 4 && token.endsWith('es')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  return token;
}

export function tokenize(text: string): string[] {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((t) => t.length > 1 && !/^\d{1,2}$/.test(t) && !STOPWORDS.has(t))
    .map(stem);
}

function trigrams(tokens: string[]): Set<string> {
  const grams = new Set<string>();
  for (const token of tokens) {
    const padded = `  ${token} `;
    for (let i = 0; i < padded.length - 2; i++) grams.add(padded.slice(i, i + 3));
  }
  return grams;
}

function intersectionSize<T>(a: Set<T>, b: Set<T>): number {
  let n = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const x of small) if (large.has(x)) n++;
  return n;
}

export interface Fingerprint {
  tokens: Set<string>;
  grams: Set<string>;
}

export function fingerprint(text: string): Fingerprint {
  const tokens = tokenize(text);
  return { tokens: new Set(tokens), grams: trigrams(tokens) };
}

/**
 * Headline similarity in [0, 1] blending token Jaccard, token overlap coefficient
 * and character-trigram Dice. Requires at least two shared content tokens.
 */
export function similarity(a: Fingerprint, b: Fingerprint): number {
  if (a.tokens.size === 0 || b.tokens.size === 0) return 0;
  const shared = intersectionSize(a.tokens, b.tokens);
  if (shared < 2) return 0;
  const jaccard = shared / (a.tokens.size + b.tokens.size - shared);
  const overlap = shared / Math.min(a.tokens.size, b.tokens.size);
  const gramShared = intersectionSize(a.grams, b.grams);
  const dice = (2 * gramShared) / (a.grams.size + b.grams.size || 1);
  return 0.4 * jaccard + 0.25 * overlap + 0.35 * dice;
}

export const TEXT_MATCH_THRESHOLD = 0.36;

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export const EMBEDDING_MATCH_THRESHOLD = 0.86;
