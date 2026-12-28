import type { StoryClusterItem } from './types';

/**
 * Normalizes a cluster's primary outlet into a canonical family key so
 * sub-feeds (e.g. `observer` + `observer-ent`, `gleaner` + `gleaner-ent`)
 * are treated as the same outlet for diversity capping.
 */
export function getPrimaryOutletKey(cluster: StoryClusterItem): string {
  const primary = cluster.articles[0];
  const slug = primary?.source?.slug?.toLowerCase().trim();
  if (slug) {
    if (slug.startsWith('observer')) return 'observer';
    if (slug.startsWith('gleaner')) return 'gleaner';
    if (slug.startsWith('nationwide')) return 'nationwide';
    if (slug.startsWith('jis')) return 'jis';
    if (slug.startsWith('tvj')) return 'tvj';
    if (slug.startsWith('cvm')) return 'cvm';
    if (slug.startsWith('jcf')) return 'jcf';
    return slug;
  }
  const name = primary?.source?.name?.toLowerCase().trim();
  return name || cluster.id;
}

/**
 * Picks up to `limit` stories for "Picks for you" with at most 1 story per
 * outlet so the widget always showcases multiple Jamaican newsrooms.
 */
export function pickDiversePicks(
  clusters: StoryClusterItem[],
  limit = 4,
): StoryClusterItem[] {
  const picked: StoryClusterItem[] = [];
  const usedOutlets = new Set<string>();
  const usedIds = new Set<string>();

  for (const cluster of clusters) {
    if (picked.length >= limit) break;
    const outlet = getPrimaryOutletKey(cluster);
    if (usedOutlets.has(outlet)) continue;
    usedOutlets.add(outlet);
    usedIds.add(cluster.id);
    picked.push(cluster);
  }

  // Fallback only if fewer than `limit` distinct outlets exist in the dataset
  if (picked.length < limit) {
    for (const cluster of clusters) {
      if (picked.length >= limit) break;
      if (usedIds.has(cluster.id)) continue;
      usedIds.add(cluster.id);
      picked.push(cluster);
    }
  }

  return picked;
}

/**
 * Recency-preserving anti-monopoly interleaving: keeps stories newest-first
 * while never allowing more than `maxConsecutive` back-to-back items from the
 * same outlet when another outlet is available.
 */
export function interleaveBySource(
  clusters: StoryClusterItem[],
  maxConsecutive = 2,
): StoryClusterItem[] {
  if (clusters.length <= maxConsecutive) return clusters;

  const remaining = [...clusters];
  const result: StoryClusterItem[] = [];

  while (remaining.length > 0) {
    const tail = result.slice(-maxConsecutive);
    const tailOutlet =
      tail.length === maxConsecutive &&
      tail.every((c) => getPrimaryOutletKey(c) === getPrimaryOutletKey(tail[0]))
        ? getPrimaryOutletKey(tail[0])
        : null;

    let pickIdx = 0;
    if (tailOutlet !== null) {
      const altIdx = remaining.findIndex(
        (c) => getPrimaryOutletKey(c) !== tailOutlet,
      );
      if (altIdx !== -1) {
        pickIdx = altIdx;
      }
    }

    const [chosen] = remaining.splice(pickIdx, 1);
    result.push(chosen);
  }

  return result;
}
