import { fetchActiveAds, fetchActiveSourceCount, fetchStoryClusters } from '@/lib/queries';
import { NewsFeedClient } from '@/components/NewsFeedClient';

export const revalidate = 60;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.myjamaicanewsfeed.com';

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'My Jamaica News Feed',
      url: SITE_URL,
      logo: `${SITE_URL}/logo-icon.png`,
      sameAs: [
        'https://whatsapp.com/channel/0029VbEo7kkHrDZh3UL45Y1O',
        'https://t.me/myjamaicanewsfeed',
        'https://www.reddit.com/r/MyJamaicaNewsFeed',
      ],
    },
    {
      '@type': 'WebSite',
      name: 'My Jamaica News Feed — News From Yaad',
      url: SITE_URL,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ],
};

export default async function HomePage() {
  const [recentClusters, govClusters, ads, totalSources] = await Promise.all([
    fetchStoryClusters(400, { days: 14 }),
    fetchStoryClusters(60, { govOnly: true, days: 14 }),
    fetchActiveAds(),
    fetchActiveSourceCount(),
  ]);

  const mergedMap = new Map(recentClusters.map((c) => [c.id, c]));
  for (const g of govClusters) {
    if (!mergedMap.has(g.id)) mergedMap.set(g.id, g);
  }
  const clusters = [...mergedMap.values()].sort(
    (a, b) => new Date(b.last_updated_at).getTime() - new Date(a.last_updated_at).getTime(),
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <NewsFeedClient
        initialClusters={clusters}
        ads={ads}
        totalSources={totalSources}
        initialTab="home"
      />
    </>
  );
}
