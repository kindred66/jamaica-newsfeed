import { XMLParser } from 'fast-xml-parser';
import type { RawItem } from '../types';
import { cleanTitle } from '../lib/text';
import { normalizeImageUrl } from '../lib/image';
import { looksLikeHtmlDocument } from './http';

const ARRAY_TAGS = new Set(['item', 'entry', 'category', 'link', 'media:content', 'media:thumbnail', 'enclosure', 'itunes:image']);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  processEntities: true,
  htmlEntities: true,
  trimValues: true,
  parseTagValue: false,
  isArray: (name) => ARRAY_TAGS.has(name),
});

type Node = unknown;

function text(node: Node): string {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number' || typeof node === 'boolean') return String(node);
  if (Array.isArray(node)) return text(node[0]);
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if ('#text' in obj) return text(obj['#text']);
  }
  return '';
}

function asArray(node: Node): unknown[] {
  if (node == null) return [];
  return Array.isArray(node) ? node : [node];
}

function rssLink(item: Record<string, unknown>): string {
  for (const l of asArray(item.link)) {
    const href = typeof l === 'object' && l ? (l as Record<string, unknown>)['@_href'] : undefined;
    const rel = typeof l === 'object' && l ? (l as Record<string, unknown>)['@_rel'] : undefined;
    if (typeof href === 'string' && (!rel || rel === 'alternate')) return href;
    const t = text(l);
    if (t) return t;
  }
  const guid = item.guid as Record<string, unknown> | string | undefined;
  if (guid && typeof guid === 'object' && guid['@_isPermaLink'] !== 'false') return text(guid);
  if (typeof guid === 'string' && /^https?:\/\//.test(guid)) return guid;
  return '';
}

function categories(item: Record<string, unknown>): string[] {
  return asArray(item.category)
    .map((c) => {
      if (c && typeof c === 'object') {
        const term = (c as Record<string, unknown>)['@_term'];
        if (typeof term === 'string') return term;
      }
      return text(c);
    })
    .filter(Boolean);
}

/**
 * Multi-step RSS thumbnail extraction waterfall:
 * 1. <media:content url="..."> (largest width if multiple)
 * 2. <media:thumbnail url="...">
 * 3. <enclosure url="..." type="image/...">
 * 4. First <img> in <content:encoded> or <description> (skip width < 150 or junk)
 */
function extractImage(item: Record<string, unknown>, contentEncoded: string, description: string, baseUrl: string): string | null {
  // 1. <media:content> — pick largest width if multiple exist.
  const mediaContents: Array<{ url: string; width: number }> = [];
  for (const node of asArray(item['media:content'])) {
    if (!node || typeof node !== 'object') continue;
    const rec = node as Record<string, unknown>;
    const medium = typeof rec['@_medium'] === 'string' ? rec['@_medium'].toLowerCase() : '';
    const type = typeof rec['@_type'] === 'string' ? rec['@_type'].toLowerCase() : '';
    const rawUrl = typeof rec['@_url'] === 'string' ? rec['@_url'] : '';
    const clean = normalizeImageUrl(rawUrl, baseUrl);
    if (!clean) continue;
    if (type && !type.startsWith('image/')) continue;
    if (medium && medium !== 'image' && !/\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(clean)) continue;
    const width = Number(rec['@_width'] ?? '0') || 0;
    mediaContents.push({ url: clean, width });
  }
  if (mediaContents.length > 0) {
    mediaContents.sort((a, b) => b.width - a.width);
    return mediaContents[0]!.url;
  }

  // 2. <media:thumbnail>
  for (const node of asArray(item['media:thumbnail'])) {
    if (!node || typeof node !== 'object') continue;
    const clean = normalizeImageUrl((node as Record<string, unknown>)['@_url'] as string | undefined, baseUrl);
    if (clean) return clean;
  }

  // 3. <enclosure type="image/...">
  for (const node of asArray(item.enclosure)) {
    if (!node || typeof node !== 'object') continue;
    const rec = node as Record<string, unknown>;
    const type = typeof rec['@_type'] === 'string' ? rec['@_type'].toLowerCase() : '';
    if (type && !type.startsWith('image/')) continue;
    const clean = normalizeImageUrl(rec['@_url'] as string | undefined, baseUrl);
    if (clean) return clean;
  }

  // 4. First <img> inside <content:encoded> or <description> (skip width < 150)
  for (const html of [contentEncoded, description]) {
    if (!html) continue;
    const imgTags = html.matchAll(/<img\b[^>]*>/gi);
    for (const m of imgTags) {
      const tag = m[0];
      const wMatch = tag.match(/\bwidth=["']?(\d+)/i);
      if (wMatch && Number(wMatch[1]) > 0 && Number(wMatch[1]) < 150) continue;
      const srcMatch = tag.match(/(?:data-lazy-src|data-src|src)=["']([^"']+)["']/i);
      const clean = normalizeImageUrl(srcMatch?.[1], baseUrl);
      if (clean) return clean;
    }
  }

  return null;
}

/** Parse RSS 2.0, RSS 1.0 (RDF) or Atom into raw items. Throws on non-feed content. */
export function parseFeed(xml: string): RawItem[] {
  if (looksLikeHtmlDocument(xml)) {
    throw new Error('Feed URL returned an HTML page, not RSS/Atom XML');
  }
  let doc: Record<string, unknown>;
  try {
    doc = parser.parse(xml) as Record<string, unknown>;
  } catch (err) {
    throw new Error(`Invalid feed XML: ${(err as Error).message}`);
  }

  const rss = doc.rss as Record<string, unknown> | undefined;
  const rdf = doc['rdf:RDF'] as Record<string, unknown> | undefined;
  const atom = doc.feed as Record<string, unknown> | undefined;

  let rawItems: unknown[] = [];
  if (rss) rawItems = asArray((rss.channel as Record<string, unknown> | undefined)?.item);
  else if (rdf) rawItems = asArray(rdf.item);
  else if (atom) rawItems = asArray(atom.entry);
  else throw new Error('Unrecognized feed format (no <rss>, <rdf:RDF> or <feed> root)');

  const items: RawItem[] = [];
  for (const node of rawItems) {
    if (!node || typeof node !== 'object') continue;
    const item = node as Record<string, unknown>;
    const title = cleanTitle(text(item.title));
    const url = rssLink(item).trim();
    if (!title || !url) continue;

    const contentEncoded = text(item['content:encoded']);
    const description = text(item.description);
    const snippetHtml = description || text(item.summary) || contentEncoded || text(item.content);
    const imageUrl = extractImage(item, contentEncoded, description || text(item.content), url);
    const publishedRaw =
      text(item.pubDate) || text(item['dc:date']) || text(item.published) || text(item.updated) || null;

    items.push({ title, url, snippet: snippetHtml || null, imageUrl, publishedRaw, feedCategories: categories(item) });
  }
  return items;
}
