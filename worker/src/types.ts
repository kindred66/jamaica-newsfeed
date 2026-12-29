export type IngestionType = 'rss' | 'wp_json' | 'html_scrape';

export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ADMIN_TOKEN?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  EMBEDDING_MODEL?: string;
  MAX_GEMINI_REWRITES?: string;
  PUSH_WEBHOOK_URL?: string;
  PUSH_WEBHOOK_SECRET?: string;
  CLUSTER_WINDOW_HOURS?: string;
  MAX_ITEMS_PER_SOURCE?: string;
}

export interface SourceRow {
  id: string;
  slug: string;
  name: string;
  feed_url: string;
  ingestion_type: IngestionType;
  is_official_gov: boolean | null;
  etag: string | null;
  last_modified: string | null;
  content_hash?: string | null;
  last_status?: number | null;
  is_active: boolean | null;
  poll_interval_minutes?: number | null;
  last_polled_at?: string | null;
}

/** An item as extracted from a feed/page, before normalization. */
export interface RawItem {
  title: string;
  url: string;
  snippet: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  publishedRaw: string | null;
  feedCategories: string[];
}

export type FetchOutcome =
  | { kind: 'not_modified'; etag: string | null; lastModified: string | null; contentHash?: string | null; status: number }
  | { kind: 'ok'; items: RawItem[]; etag: string | null; lastModified: string | null; contentHash?: string | null; status: number; fromHtmlScrape?: boolean };

export const CATEGORIES = [
  'Government & Public Programs',
  'Crime & Courts',
  'Politics',
  'Business & Economy',
  'Weather & Disaster',
  'Sports',
  'Entertainment',
  "Regional & Int'l",
  'General',
] as const;

export type Category = (typeof CATEGORIES)[number];

/** A fully normalized article ready for clustering + insert. */
export interface Candidate {
  sourceId: string;
  sourceSlug: string;
  title: string;
  canonicalUrl: string;
  urlHash: string;
  snippet: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  isVideoOnlySource?: boolean;
  publishedAt: string; // ISO-8601 with -05:00 offset (America/Jamaica)
  category: Category;
  parish: string | null;
  isGovProgram: boolean;
  embedding?: number[];
}

export interface ClusterArticle {
  title: string;
  source_id: string | null;
  canonical_url?: string | null;
  category: string | null;
  content_snippet: string | null;
  image_url?: string | null;
  video_url?: string | null;
  sources?: { slug?: string | null } | Array<{ slug?: string | null }> | null;
}

export interface ClusterRow {
  id: string;
  neutral_headline: string;
  neutral_summary: string | null;
  category: string;
  parish_region: string | null;
  is_gov_program: boolean | null;
  image_url?: string | null;
  video_url?: string | null;
  has_video?: boolean | null;
  source_count: number | null;
  last_updated_at: string;
  created_at: string;
}
