import { NextResponse } from 'next/server';
import { fetchActiveSourceCount, fetchStoryClusters } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLimit = Number(searchParams.get('limit') ?? '100');
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.trunc(rawLimit))) : 100;

  const [clusters, totalSources] = await Promise.all([
    fetchStoryClusters(limit),
    fetchActiveSourceCount(),
  ]);

  return NextResponse.json(
    { clusters, totalSources, fetchedAt: new Date().toISOString() },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    },
  );
}
