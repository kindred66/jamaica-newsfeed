import type { StoryClusterItem } from '@/lib/types';

export const PRIORITY_CATEGORIES = [
  'Politics',
  'Crime & Courts',
  'Business & Economy',
  'Government & Public Programs',
  'General',
  "Regional & Int'l",
  'Weather & Disaster',
  'Sports',
] as const;

export const SHORT_CATEGORY: Record<string, string> = {
  'Government & Public Programs': 'Gov Notice',
  'Crime & Courts': 'Crime & Courts',
  'Business & Economy': 'Business',
  'Weather & Disaster': 'Weather',
};

export function pickDailyTopFive(clusters: StoryClusterItem[]): StoryClusterItem[] {
  if (clusters.length === 0) return [];

  const latestMs = Math.max(...clusters.map((c) => new Date(c.last_updated_at).getTime() || 0));
  const cutoff = latestMs - 48 * 3_600_000;
  const recent = clusters.filter((c) => new Date(c.last_updated_at).getTime() >= cutoff);
  const pool = [...(recent.length >= 5 ? recent : clusters)].sort((a, b) => {
    if (b.source_count !== a.source_count) return b.source_count - a.source_count;
    return new Date(b.last_updated_at).getTime() - new Date(a.last_updated_at).getTime();
  });

  const picked: StoryClusterItem[] = [];
  const pickedIds = new Set<string>();
  const usedCategories = new Set<string>();

  for (const cat of PRIORITY_CATEGORIES) {
    if (picked.length >= 5) break;
    const match = pool.find((c) => c.category === cat && !pickedIds.has(c.id));
    if (match) {
      picked.push(match);
      pickedIds.add(match.id);
      usedCategories.add(cat);
    }
  }

  for (const c of pool) {
    if (picked.length >= 5) break;
    if (!pickedIds.has(c.id) && !usedCategories.has(c.category)) {
      picked.push(c);
      pickedIds.add(c.id);
      usedCategories.add(c.category);
    }
  }
  for (const c of pool) {
    if (picked.length >= 5) break;
    if (!pickedIds.has(c.id)) {
      picked.push(c);
      pickedIds.add(c.id);
    }
  }

  return picked;
}
