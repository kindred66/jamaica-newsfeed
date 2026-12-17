export const DEVICE_OPTIONS = [
  'Android Phone',
  'iPhone (iOS)',
  'Windows PC / Laptop',
  'Mac',
  'Tablet',
] as const;

export const BROWSER_OPTIONS = [
  'Chrome',
  'Safari',
  'Edge',
  'Firefox',
  'Other',
] as const;

export const LOAD_SPEED_OPTIONS = [
  'Fast / Instant',
  'Okay',
  'Slow',
  'Failed to load',
] as const;

export const FEATURES_TRIED_OPTIONS = [
  'Trending Now carousel',
  'Category filter pills',
  'Gov Programs & Public Notices tab',
  'Search bar',
  'Clicking source pills',
  'Install / Add to Home Screen',
  'Left/Right scrolling',
] as const;

export const NEUTRAL_GROUPING_OPTIONS = [
  'Yes, very clear',
  'Mostly, a few looked off',
  'No / Needs work',
  "Didn't notice this feature",
] as const;

export const WOULD_INSTALL_OPTIONS = [
  'Yes, definitely',
  'Maybe, with a few tweaks',
  'Probably not',
] as const;

export interface BetaFeedbackPayload {
  device: string;
  browser: string;
  ease_of_use: number;
  load_speed: string;
  features_tried: string[];
  broken_or_weird?: string | null;
  suggested_sources?: string | null;
  neutral_grouping_fair: string;
  would_install: string;
  other_feedback?: string | null;
}

export interface BetaFeedbackRow extends BetaFeedbackPayload {
  id: string;
  created_at: string;
}

export function formatFeedbackWhatsAppSummary(data: BetaFeedbackPayload): string {
  const lines = [
    '🇯🇲 *My Jamaica News Feed — Beta Feedback*',
    `• *Device:* ${data.device}`,
    `• *Browser:* ${data.browser}`,
    `• *Ease of Use:* ${data.ease_of_use}/5`,
    `• *Load Speed:* ${data.load_speed}`,
    `• *Features Tried:* ${data.features_tried.length > 0 ? data.features_tried.join(', ') : 'None selected'}`,
    `• *Neutral & Grouping Fair/Clear:* ${data.neutral_grouping_fair}`,
    `• *Would Install App/APK:* ${data.would_install}`,
  ];

  if (data.broken_or_weird?.trim()) {
    lines.push(`• *Issues / Broken:* ${data.broken_or_weird.trim()}`);
  }
  if (data.suggested_sources?.trim()) {
    lines.push(`• *Suggested Sources:* ${data.suggested_sources.trim()}`);
  }
  if (data.other_feedback?.trim()) {
    lines.push(`• *Other Feedback:* ${data.other_feedback.trim()}`);
  }

  return lines.join('\n');
}
