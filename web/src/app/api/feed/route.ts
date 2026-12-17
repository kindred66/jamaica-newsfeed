import { NextResponse } from 'next/server';
import { fetchActiveSourceCount, fetchStoryClusters } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [clusters, totalSources] = await Promise.all([
    fetchStoryClusters(50),
    fetchActiveSourceCount(),
  ]);

  return NextResponse.json(
    { clusters, totalSources, fetchedAt: new Date().toISOString() },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
