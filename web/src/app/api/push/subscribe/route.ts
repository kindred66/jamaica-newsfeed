import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

interface SubscribePayload {
  subscription?: {
    endpoint?: string;
    keys?: {
      p256dh?: string;
      auth?: string;
    };
  };
  topics?: string[];
  parish_filter?: string | null;
  gov_only?: boolean;
}

const ALLOWED_TOPICS = new Set(['breaking', 'gov']);

export async function POST(request: Request) {
  let body: SubscribePayload;
  try {
    body = (await request.json()) as SubscribePayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const endpoint = body.subscription?.endpoint?.trim();
  const p256dh = body.subscription?.keys?.p256dh?.trim();
  const auth = body.subscription?.keys?.auth?.trim();

  if (!endpoint || !p256dh || !auth || !endpoint.startsWith('https://')) {
    return NextResponse.json({ error: 'Invalid push subscription' }, { status: 400 });
  }

  const govOnly = Boolean(body.gov_only);
  const parishFilter = body.parish_filter?.trim() || null;
  const rawTopics = govOnly ? ['gov'] : (body.topics ?? ['breaking', 'gov']);
  const topics = rawTopics.filter((t) => ALLOWED_TOPICS.has(t));
  const db = getAdminSupabase();
  if (!db) {
    return NextResponse.json({ error: 'Server push storage not configured' }, { status: 503 });
  }

  const { error } = await db.from('push_subscriptions').upsert(
    {
      endpoint,
      p256dh,
      auth,
      topics: topics.length > 0 ? topics : ['breaking', 'gov'],
      parish_filter: parishFilter,
      gov_only: govOnly,
      user_agent: request.headers.get('user-agent')?.slice(0, 250) ?? null,
    },
    { onConflict: 'endpoint' },
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  let body: { endpoint?: string };
  try {
    body = (await request.json()) as { endpoint?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!body.endpoint) {
    return NextResponse.json({ error: 'Endpoint required' }, { status: 400 });
  }

  const db = getAdminSupabase();
  if (!db) return NextResponse.json({ ok: true });

  await db.from('push_subscriptions').delete().eq('endpoint', body.endpoint);
  return NextResponse.json({ ok: true });
}
