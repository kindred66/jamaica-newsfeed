import { NextResponse } from 'next/server';
import { fetchActiveSourceCount, fetchStoryClusters } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLimit = Number(searchParams.get('limit') ?? '120');
  const limit = Number.isFinite(rawLimit) ? Math.min(200, Math.max(10, rawLimit)) : 50;

  const [clusters, totalSources] = await Promise.all([
    fetchStoryClusters(limit),
    fetchActiveSourceCount(),
  ]);

  return NextResponse.json(
    { clusters, totalSources, fetchedAt: new Date().toISOString() },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
