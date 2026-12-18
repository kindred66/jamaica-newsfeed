import { NextResponse } from 'next/server';
import * as webpush from 'web-push';
import { getAdminSupabase } from '@/lib/supabase';

interface NotifyEvent {
  clusterId: string;
  headline: string;
  category: string;
  parishRegion?: string | null;
  topic: 'breaking' | 'gov';
  sourceCount: number;
}

export async function POST(request: Request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET;
  if (secret && request.headers.get('x-push-secret') !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:alerts@jamaicanewsfeed.example';

  if (!vapidPublic || !vapidPrivate) {
    return NextResponse.json({ ok: false, skipped: 'VAPID keys not configured' }, { status: 202 });
  }

  let body: { events?: NotifyEvent[] };
  try {
    body = (await request.json()) as { events?: NotifyEvent[] };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const events = body.events ?? [];
  if (events.length === 0) return NextResponse.json({ sent: 0 });

  const db = getAdminSupabase();
  if (!db) return NextResponse.json({ error: 'Supabase admin not configured' }, { status: 503 });

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  const { data: subs, error } = await db
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth, topics, parish_filter, gov_only');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const subscriptions = (subs ?? []) as Array<{
    id: string;
    endpoint: string;
    p256dh: string;
    auth: string;
    topics: string[];
    parish_filter: string | null;
    gov_only: boolean;
  }>;

  let sent = 0;
  const expiredIds: string[] = [];

  for (const ev of events.slice(0, 3)) {
    const title = ev.topic === 'gov' ? 'Gov Program & Public Notice' : 'Breaking News · Jamaica';
    const payload = JSON.stringify({
      title,
      body: ev.headline,
      icon: '/icon-192.png',
      tag: `cluster-${ev.clusterId}`,
      url: ev.topic === 'gov' ? '/?tab=gov' : '/',
    });

    const targets = subscriptions.filter((s) => {
      const topicMatch = s.gov_only
        ? ev.topic === 'gov'
        : (s.topics ?? []).includes(ev.topic);
      const parishMatch =
        !s.parish_filter || !ev.parishRegion || s.parish_filter === ev.parishRegion;
      return topicMatch && parishMatch;
    });
    await Promise.all(
      targets.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload,
          );
          sent++;
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) expiredIds.push(sub.id);
        }
      }),
    );
  }

  if (expiredIds.length > 0) {
    await db.from('push_subscriptions').delete().in('id', expiredIds);
  }

  return NextResponse.json({ sent, pruned: expiredIds.length });
}
