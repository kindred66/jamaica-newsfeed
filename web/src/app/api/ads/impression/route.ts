import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  let body: { adId?: string };
  try {
    body = (await request.json()) as { adId?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!body.adId || !UUID_RE.test(body.adId)) {
    return NextResponse.json({ error: 'Valid adId required' }, { status: 400 });
  }

  const db = getAdminSupabase();
  if (!db) return NextResponse.json({ ok: false, skipped: true }, { status: 202 });

  const { error } = await db.rpc('increment_ad_impression', { ad_id: body.adId });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
