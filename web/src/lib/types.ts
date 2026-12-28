export type AdSlotName = 'feed_native' | 'top_banner' | 'gov_tab_sponsor' | 'sticky_bottom';
export type AdType = 'direct_sponsor' | 'network_script';

export interface SourceInfo {
  id: string;
  slug: string;
  name: string;
  is_official_gov: boolean;
}

export interface ArticleLink {
  id: string;
  title: string;
  canonical_url: string;
  image_url: string | null;
  video_url: string | null;
  published_at: string;
  source: SourceInfo | null;
}

export interface StoryClusterItem {
  id: string;
  neutral_headline: string;
  neutral_summary: string | null;
  category: string;
  parish_region: string | null;
  is_gov_program: boolean;
  image_url: string | null;
  video_url: string | null;
  has_video: boolean;
  source_count: number;
  last_updated_at: string;
  created_at: string;
  articles: ArticleLink[];
}

export interface AdPlacement {
  id: string;
  slot_name: AdSlotName;
  ad_type: AdType;
  sponsor_name: string | null;
  headline: string | null;
  cta_label: string | null;
  image_url: string | null;
  target_url: string | null;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

export const FEED_CATEGORIES = [
  'All',
  'Videos',
  'Gov Programs & Public Notices',
  'Politics',
  'Crime & Courts',
  'Business & Economy',
  'Weather & Disaster',
  'Sports',
  'Entertainment',
  "Regional & Int'l",
] as const;

export type FeedCategoryFilter = (typeof FEED_CATEGORIES)[number];
