import { NextResponse } from 'next/server';
import { fetchStoryClusters } from '@/lib/queries';
import { pickDailyTopFive, SHORT_CATEGORY } from '@/lib/topFive';
import { getOrgLogo } from '@/lib/orgLogos';
import { formatRelativeJamaica } from '@/lib/time';
import type { StoryClusterItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isEligibleForMorningBrief(cluster: StoryClusterItem): boolean {
  if (cluster.category === 'Entertainment') return false;
  if (cluster.articles.length === 0) return false;
  return cluster.articles.some(
    (a) => !a.source?.slug?.endsWith('-yt') && !/youtube\.com|youtu\.be/i.test(a.canonical_url),
  );
}

function formatJamaicaDateHeader(now: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Jamaica',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(now);
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get('authorization')?.trim();
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!botToken) {
    return NextResponse.json({ error: 'TELEGRAM_BOT_TOKEN not configured' }, { status: 500 });
  }

  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() || '@myjamaicanewsfeed';

  const [recentClusters, govClusters] = await Promise.all([
    fetchStoryClusters(150, { days: 2 }),
    fetchStoryClusters(40, { govOnly: true, days: 2 }),
  ]);

  const merged = new Map(recentClusters.map((c) => [c.id, c]));
  for (const g of govClusters) {
    if (!merged.has(g.id)) merged.set(g.id, g);
  }

  const pool = [...merged.values()].filter(isEligibleForMorningBrief);
  const top5 = pickDailyTopFive(pool);

  if (top5.length === 0) {
    return NextResponse.json({ ok: false, count: 0, error: 'No eligible stories found' }, { status: 404 });
  }

  const dateLabel = formatJamaicaDateHeader(new Date());
  const lines: string[] = [
    `<b>🇯🇲 My Jamaica News Feed — Morning Brief</b>`,
    `<i>${escapeHtml(dateLabel)}</i>`,
    '',
  ];

  top5.forEach((c, idx) => {
    const lead = c.articles[0];
    const org = lead
      ? getOrgLogo(lead.source?.slug, lead.canonical_url, lead.source?.name)
      : null;
    const outlet = org?.shortLabel || lead?.source?.name || 'Jamaica News';
    const cat = SHORT_CATEGORY[c.category] ?? c.category;
    const rel = formatRelativeJamaica(c.last_updated_at);
    const headline = escapeHtml(c.neutral_headline);

    if (lead?.canonical_url) {
      lines.push(`${idx + 1}. <a href="${escapeHtml(lead.canonical_url)}">${headline}</a>`);
    } else {
      lines.push(`${idx + 1}. ${headline}`);
    }
    lines.push(`<i>${escapeHtml(`${cat} · ${outlet} · ${rel}`)}</i>`);
    lines.push('');
  });

  lines.push(
    `Read the full live feed: <a href="https://www.myjamaicanewsfeed.com">myjamaicanewsfeed.com</a>`,
  );

  const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });

  const tgJson = (await tgRes.json()) as {
    ok?: boolean;
    description?: string;
    result?: { message_id?: number };
  };

  console.log('[telegram-brief]', {
    ok: Boolean(tgJson.ok),
    status: tgRes.status,
    count: top5.length,
    chatId,
    messageId: tgJson.result?.message_id ?? null,
    description: tgJson.description ?? null,
  });

  if (!tgRes.ok || !tgJson.ok) {
    return NextResponse.json(
      { ok: false, count: top5.length, error: tgJson.description || `Telegram HTTP ${tgRes.status}` },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    count: top5.length,
    messageId: tgJson.result?.message_id ?? null,
  });
}
