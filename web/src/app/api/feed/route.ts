import { NextResponse } from 'next/server';
import { fetchActiveSourceCount, fetchStoryClustersPage } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category')?.trim() || undefined;
  const cursor = searchParams.get('cursor')?.trim() || null;

  const rawLimit = Number(searchParams.get('limit') ?? (category ? '120' : '100'));
  const limit = Number.isFinite(rawLimit) ? Math.min(400, Math.max(1, Math.trunc(rawLimit))) : 100;

  const rawDays = searchParams.get('days');
  const parsedDays = rawDays !== null ? Number(rawDays) : 14;
  const days = Number.isFinite(parsedDays) && parsedDays > 0 ? Math.min(90, Math.trunc(parsedDays)) : 14;

  // Backwards-compatible legacy offset / page support when no cursor is supplied
  const rawOffset = searchParams.get('offset');
  const rawPage = searchParams.get('page');
  let offset = 0;
  if (!cursor) {
    if (rawOffset !== null && Number.isFinite(Number(rawOffset))) {
      offset = Math.max(0, Math.trunc(Number(rawOffset)));
    } else if (rawPage !== null && Number.isFinite(Number(rawPage))) {
      const pageNum = Math.max(1, Math.trunc(Number(rawPage)));
      offset = (pageNum - 1) * limit;
    }
  }

  const [pageResult, totalSources] = await Promise.all([
    fetchStoryClustersPage(limit, { category, days, cursor, offset }),
    fetchActiveSourceCount(),
  ]);

  return NextResponse.json(
    {
      clusters: pageResult.clusters,
      nextCursor: pageResult.nextCursor,
      totalSources,
      category: category ?? 'All',
      days,
      fetchedAt: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    },
  );
}
