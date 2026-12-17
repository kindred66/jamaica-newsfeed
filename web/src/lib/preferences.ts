export interface UserPreferences {
  homeParish: string | null;
  mutedCategories: string[];
  mutedSources: string[];
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  homeParish: null,
  mutedCategories: [],
  mutedSources: [],
};

const STORAGE_KEY = 'ja-newsfeed-prefs-v1';

export function loadPreferences(): UserPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      homeParish: typeof parsed.homeParish === 'string' ? parsed.homeParish : null,
      mutedCategories: Array.isArray(parsed.mutedCategories)
        ? parsed.mutedCategories.filter((x): x is string => typeof x === 'string')
        : [],
      mutedSources: Array.isArray(parsed.mutedSources)
        ? parsed.mutedSources.filter((x): x is string => typeof x === 'string')
        : [],
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export const ALL_PARISHES = [
  'Kingston',
  'St. Andrew',
  'St. Catherine',
  'Clarendon',
  'Manchester',
  'St. Elizabeth',
  'Westmoreland',
  'Hanover',
  'St. James',
  'Trelawny',
  'St. Ann',
  'St. Mary',
  'Portland',
  'St. Thomas',
] as const;

export const KNOWN_SOURCES = [
  { slug: 'jis', name: 'Jamaica Information Service (JIS)' },
  { slug: 'nationwide', name: 'Nationwide 90FM' },
  { slug: 'observer', name: 'Jamaica Observer' },
  { slug: 'cvm', name: 'CVM TV' },
  { slug: 'tvj', name: 'Television Jamaica (TVJ)' },
  { slug: 'western-mirror', name: 'Western Mirror' },
] as const;
