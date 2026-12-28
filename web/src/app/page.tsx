import { fetchActiveAds, fetchActiveSourceCount, fetchStoryClusters } from '@/lib/queries';
import { NewsFeedClient } from '@/components/NewsFeedClient';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const initialTab =
    params.tab === 'gov' ? 'gov' : params.tab === 'all' ? 'all' : 'home';

  const [clusters, ads, totalSources] = await Promise.all([
    fetchStoryClusters(120),
    fetchActiveAds(),
    fetchActiveSourceCount(),
  ]);

  return (
    <NewsFeedClient
      initialClusters={clusters}
      ads={ads}
      totalSources={totalSources}
      initialTab={initialTab}
    />
  );
}
