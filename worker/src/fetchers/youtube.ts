import type { RawItem } from '../types';

export const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function extractYouTubeChannelId(feedUrl: string): string | null {
  try {
    const u = new URL(feedUrl);
    const cid = u.searchParams.get('channel_id');
    if (cid && /^UC[a-zA-Z0-9_-]{20,}$/.test(cid)) return cid;
  } catch {
    // ignore invalid URL
  }
  const match = feedUrl.match(/channel\/(UC[a-zA-Z0-9_-]{20,})/);
  return match?.[1] ?? null;
}

/**
 * Convert relative YouTube strings like "Streamed 2 hours ago" or "1 day ago"
 * into an approximate ISO UTC timestamp so recency sorting & age filters work.
 */
export function parseRelativeYouTubeTime(text: string | null | undefined, now: Date = new Date()): string | null {
  if (!text) return null;
  const cleaned = text.replace(/^streamed\s+/i, '').trim().toLowerCase();
  if (cleaned === 'just now' || cleaned === 'live') return now.toISOString();

  const m = cleaned.match(/(\d+)\s*(seconds?|minutes?|hours?|days?|weeks?|months?|years?|s|m|h|d|w|mo|y)\b(?:\s+ago)?/);
  if (!m) return null;
  const value = Number(m[1]);
  if (!Number.isFinite(value)) return null;

  const unit = m[2] ?? '';
  if (!unit) return null;
  const unitMs = unit.startsWith('mo')
    ? 30 * 86_400_000
    : unit.startsWith('s')
      ? 1_000
      : unit.startsWith('m')
        ? 60_000
        : unit.startsWith('h')
          ? 3_600_000
          : unit.startsWith('d')
            ? 86_400_000
            : unit.startsWith('w')
              ? 7 * 86_400_000
              : unit.startsWith('y')
                ? 365 * 86_400_000
                : 0;
  return unitMs > 0 ? new Date(now.getTime() - value * unitMs).toISOString() : null;
}

function collectVideoNodes(
  node: unknown,
  renderers: Array<Record<string, unknown>>,
  lockups: Array<Record<string, unknown>>,
): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectVideoNodes(item, renderers, lockups);
    return;
  }
  const rec = node as Record<string, unknown>;
  const renderer = rec.videoRenderer ?? rec.gridVideoRenderer;
  if (renderer && typeof renderer === 'object') {
    renderers.push(renderer as Record<string, unknown>);
  }
  if (rec.lockupViewModel && typeof rec.lockupViewModel === 'object') {
    lockups.push(rec.lockupViewModel as Record<string, unknown>);
  }
  for (const val of Object.values(rec)) {
    if (val && typeof val === 'object') collectVideoNodes(val, renderers, lockups);
  }
}

function extractBalancedJson(text: string, braceStart: number): string | null {
  if (text[braceStart] !== '{') return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = braceStart; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return text.slice(braceStart, i + 1);
    }
  }
  return null;
}

export function parseYouTubeVideosHtml(html: string, now: Date = new Date()): RawItem[] {
  const match = html.match(/(?:var\s+ytInitialData|window\["ytInitialData"\])\s*=\s*\{/);
  if (!match || match.index === undefined) return [];

  const braceStart = html.indexOf('{', match.index);
  const rawJson = extractBalancedJson(html, braceStart);
  if (!rawJson) return [];

  let data: unknown;
  try {
    data = JSON.parse(rawJson);
  } catch {
    return [];
  }

  const renderers: Array<Record<string, unknown>> = [];
  const lockups: Array<Record<string, unknown>> = [];
  collectVideoNodes(data, renderers, lockups);

  const items: RawItem[] = [];
  const seen = new Set<string>();

  for (const lv of lockups) {
    const contentId = typeof lv.contentId === 'string' ? lv.contentId : '';
    const watchEndpointId = (
      (lv.rendererContext as Record<string, unknown> | undefined)
        ?.commandContext as Record<string, unknown> | undefined
    )?.onTap as Record<string, unknown> | undefined;
    const epVideoId = (
      (watchEndpointId?.innertubeCommand as Record<string, unknown> | undefined)
        ?.watchEndpoint as Record<string, unknown> | undefined
    )?.videoId;
    const videoId = /^[a-zA-Z0-9_-]{11}$/.test(contentId)
      ? contentId
      : typeof epVideoId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(epVideoId)
        ? epVideoId
        : '';
    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);

    const metaVm = (lv.metadata as Record<string, unknown> | undefined)
      ?.lockupMetadataViewModel as Record<string, unknown> | undefined;
    const title = (metaVm?.title as { content?: string } | undefined)?.content ?? '';
    if (!title) continue;

    const rows = (
      (metaVm?.metadata as Record<string, unknown> | undefined)
        ?.contentMetadataViewModel as Record<string, unknown> | undefined
    )?.metadataRows as Array<{ metadataParts?: Array<{ text?: { content?: string }; accessibilityLabel?: string }> }> | undefined;

    let publishedRaw: string | null = null;
    for (const row of rows ?? []) {
      for (const part of row.metadataParts ?? []) {
        const candidate = part.accessibilityLabel ?? part.text?.content;
        const parsed = parseRelativeYouTubeTime(candidate, now);
        if (parsed) {
          publishedRaw = parsed;
          break;
        }
      }
      if (publishedRaw) break;
    }

    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    items.push({
      url: watchUrl,
      title,
      snippet: null,
      imageUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      videoUrl: watchUrl,
      publishedRaw,
      feedCategories: ['Videos'],
    });
  }

  for (const vr of renderers) {
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId) || seen.has(videoId)) continue;
    seen.add(videoId);

    const titleObj = vr.title as { simpleText?: string; runs?: Array<{ text?: string }> } | undefined;
    const title = titleObj?.runs?.[0]?.text ?? titleObj?.simpleText ?? '';
    if (!title) continue;

    const pubText = (vr.publishedTimeText as { simpleText?: string } | undefined)?.simpleText ?? null;
    const publishedRaw = parseRelativeYouTubeTime(pubText, now);
    const snippet =
      (vr.descriptionSnippet as { runs?: Array<{ text?: string }> } | undefined)?.runs
        ?.map((r) => r.text ?? '')
        .join('') ?? null;

    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    items.push({
      url: watchUrl,
      title,
      snippet,
      imageUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      videoUrl: watchUrl,
      publishedRaw,
      feedCategories: ['Videos'],
    });
  }
  return items;
}

export async function fetchYouTubeVideosFallback(
  channelId: string,
  timeoutMs = 15_000,
): Promise<RawItem[]> {
  const url = `https://www.youtube.com/channel/${channelId}/videos`;
  let lastErr: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 800));
    }
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': BROWSER_USER_AGENT,
          'Accept-Language': 'en-US,en;q=0.9',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        lastErr = new Error(`YouTube /videos HTTP ${res.status}`);
        continue;
      }
      const html = await res.text();
      return parseYouTubeVideosHtml(html);
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr ?? 'YouTube fallback failed'));
}
