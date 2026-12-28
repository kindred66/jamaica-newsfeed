import { NextResponse } from 'next/server';
import { fetchActiveSourceCount, fetchStoryClusters } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category')?.trim() || undefined;
  const rawLimit = Number(searchParams.get('limit') ?? (category ? '120' : '100'));
  const limit = Number.isFinite(rawLimit) ? Math.min(400, Math.max(1, Math.trunc(rawLimit))) : 100;
  const rawDays = searchParams.get('days');
  const parsedDays = rawDays !== null ? Number(rawDays) : 14;
  const days = Number.isFinite(parsedDays) && parsedDays > 0 ? Math.min(90, Math.trunc(parsedDays)) : 14;

  const [clusters, totalSources] = await Promise.all([
    fetchStoryClusters(limit, { category, days }),
    fetchActiveSourceCount(),
  ]);

  return NextResponse.json(
    { clusters, totalSources, category: category ?? 'All', days, fetchedAt: new Date().toISOString() },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    },
  );
}
