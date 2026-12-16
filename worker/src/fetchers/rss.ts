import { XMLParser } from 'fast-xml-parser';
import type { RawItem } from '../types';
import { cleanTitle } from '../lib/text';
import { looksLikeHtmlDocument } from './http';

const ARRAY_TAGS = new Set(['item', 'entry', 'category', 'link']);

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

    const snippetHtml =
      text(item.description) || text(item.summary) || text(item['content:encoded']) || text(item.content);
    const publishedRaw =
      text(item.pubDate) || text(item['dc:date']) || text(item.published) || text(item.updated) || null;

    items.push({ title, url, snippet: snippetHtml || null, publishedRaw, feedCategories: categories(item) });
  }
  return items;
}
