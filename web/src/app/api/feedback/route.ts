import { NextResponse } from 'next/server';
import { getAdminSupabase, getPublicSupabase } from '@/lib/supabase';
import {
  BROWSER_OPTIONS,
  DEVICE_OPTIONS,
  FEATURES_TRIED_OPTIONS,
  LOAD_SPEED_OPTIONS,
  NEUTRAL_GROUPING_OPTIONS,
  WOULD_INSTALL_OPTIONS,
  type BetaFeedbackPayload,
} from '@/lib/feedback';

const DEVICE_SET = new Set<string>(DEVICE_OPTIONS);
const BROWSER_SET = new Set<string>(BROWSER_OPTIONS);
const SPEED_SET = new Set<string>(LOAD_SPEED_OPTIONS);
const FEATURE_SET = new Set<string>(FEATURES_TRIED_OPTIONS);
const NEUTRAL_SET = new Set<string>(NEUTRAL_GROUPING_OPTIONS);
const INSTALL_SET = new Set<string>(WOULD_INSTALL_OPTIONS);

function cleanOptionalText(value: unknown, maxLen = 2000): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : null;
}

export async function POST(request: Request) {
  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const device = typeof raw.device === 'string' ? raw.device.trim() : '';
  const browser = typeof raw.browser === 'string' ? raw.browser.trim() : '';
  const easeOfUse = Number(raw.ease_of_use);
  const loadSpeed = typeof raw.load_speed === 'string' ? raw.load_speed.trim() : '';
  const neutralGroupingFair =
    typeof raw.neutral_grouping_fair === 'string' ? raw.neutral_grouping_fair.trim() : '';
  const wouldInstall = typeof raw.would_install === 'string' ? raw.would_install.trim() : '';

  if (!DEVICE_SET.has(device)) {
    return NextResponse.json({ error: 'Please select the device you tested on.' }, { status: 400 });
  }
  if (!BROWSER_SET.has(browser)) {
    return NextResponse.json({ error: 'Please select the browser you used.' }, { status: 400 });
  }
  if (!Number.isInteger(easeOfUse) || easeOfUse < 1 || easeOfUse > 5) {
    return NextResponse.json({ error: 'Please rate overall ease of use from 1 to 5.' }, { status: 400 });
  }
  if (!SPEED_SET.has(loadSpeed)) {
    return NextResponse.json({ error: 'Please select the load speed.' }, { status: 400 });
  }
  if (!NEUTRAL_SET.has(neutralGroupingFair)) {
    return NextResponse.json(
      { error: 'Please answer whether neutral headlines & grouping felt fair and clear.' },
      { status: 400 },
    );
  }
  if (!INSTALL_SET.has(wouldInstall)) {
    return NextResponse.json(
      { error: 'Please answer whether you would install this as an app / APK.' },
      { status: 400 },
    );
  }

  const featuresTried = Array.isArray(raw.features_tried)
    ? Array.from(
        new Set(
          raw.features_tried.filter(
            (item): item is string => typeof item === 'string' && FEATURE_SET.has(item),
          ),
        ),
      )
    : [];

  const payload: BetaFeedbackPayload = {
    device,
    browser,
    ease_of_use: easeOfUse,
    load_speed: loadSpeed,
    features_tried: featuresTried,
    broken_or_weird: cleanOptionalText(raw.broken_or_weird),
    suggested_sources: cleanOptionalText(raw.suggested_sources),
    neutral_grouping_fair: neutralGroupingFair,
    would_install: wouldInstall,
    other_feedback: cleanOptionalText(raw.other_feedback),
  };

  const db = getPublicSupabase() ?? getAdminSupabase();
  if (!db) {
    return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
  }

  const { error } = await db.from('beta_feedback').insert(payload);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
