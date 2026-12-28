import type { SourceRow } from '../types';

export const USER_AGENT =
  'JamaicaNewsfeedBot/1.0 (+https://github.com/kindred66/jamaica-newsfeed; headline aggregator, links to original articles)';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export type ConditionalResponse =
  | { notModified: true; etag: string | null; lastModified: string | null }
  | { notModified: false; body: string; etag: string | null; lastModified: string | null; finalUrl: string; contentType: string };

const MAX_BODY_BYTES = 3_000_000;

/** GET with If-None-Match / If-Modified-Since based on the source's stored validators. */
export async function conditionalFetch(
  url: string,
  source: Pick<SourceRow, 'etag' | 'last_modified'>,
  accept: string,
  timeoutMs = 15_000,
  userAgent = USER_AGENT,
): Promise<ConditionalResponse> {
  const headers: Record<string, string> = { 'User-Agent': userAgent, Accept: accept };
  if (source.etag) headers['If-None-Match'] = source.etag;
  if (source.last_modified) headers['If-Modified-Since'] = source.last_modified;

  const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  const etag = res.headers.get('ETag');
  const lastModified = res.headers.get('Last-Modified');

  if (res.status === 304) {
    return { notModified: true, etag: etag ?? source.etag, lastModified: lastModified ?? source.last_modified };
  }
  if (!res.ok) {
    throw new HttpError(res.status, `HTTP ${res.status} ${res.statusText || ''}`.trim());
  }

  const declared = Number(res.headers.get('Content-Length') ?? '0');
  if (declared > MAX_BODY_BYTES) throw new Error(`Response too large (${declared} bytes)`);
  const body = await res.text();
  if (body.length > MAX_BODY_BYTES) throw new Error(`Response too large (${body.length} chars)`);

  return {
    notModified: false,
    body,
    etag,
    lastModified,
    finalUrl: res.url || url,
    contentType: res.headers.get('Content-Type') ?? '',
  };
}

export function looksLikeHtmlDocument(body: string): boolean {
  return /^\s*(?:<!doctype html|<html[\s>])/i.test(body);
}
