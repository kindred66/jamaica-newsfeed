/**
 * America/Jamaica is UTC-05:00 year-round (no daylight saving since 1983),
 * so a fixed offset is exact.
 */
const JAMAICA_OFFSET_MINUTES = -5 * 60;
const HAS_ZONE = /(?:Z|[+-]\d{2}:?\d{2}|\b(?:GMT|UTC|UT|EST|EDT|CST|CDT|MST|MDT|PST|PDT))\s*$/i;
const ISO_NO_ZONE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/;

/** Parse a feed timestamp. Times without a zone are interpreted as Jamaica local time. */
export function parseFeedDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;

  if (HAS_ZONE.test(s)) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? null : new Date(t);
  }

  if (ISO_NO_ZONE.test(s)) {
    const iso = s.includes('T') || s.includes(' ') ? s.replace(' ', 'T') : `${s}T00:00:00`;
    const t = Date.parse(`${iso}-05:00`);
    return Number.isNaN(t) ? null : new Date(t);
  }

  // Other zone-less formats (e.g. "16 Dec 2026 15:00"): parse as UTC, then shift to Jamaica.
  const t = Date.parse(`${s} GMT`);
  if (Number.isNaN(t)) return null;
  return new Date(t - JAMAICA_OFFSET_MINUTES * 60_000);
}

/** Format an instant as ISO-8601 in Jamaica time, e.g. 2026-12-16T15:58:01-05:00. */
export function toJamaicaIso(date: Date): string {
  const local = new Date(date.getTime() + JAMAICA_OFFSET_MINUTES * 60_000);
  return `${local.toISOString().slice(0, 19)}-05:00`;
}

/**
 * Normalize to a Jamaica-offset ISO string. Missing/invalid dates fall back to `now`;
 * dates more than 10 minutes in the future are clamped to `now`.
 */
export function normalizeToJamaica(raw: string | null | undefined, now: Date = new Date()): string {
  const parsed = parseFeedDate(raw);
  if (!parsed) return toJamaicaIso(now);
  if (parsed.getTime() - now.getTime() > 10 * 60_000) return toJamaicaIso(now);
  return toJamaicaIso(parsed);
}
