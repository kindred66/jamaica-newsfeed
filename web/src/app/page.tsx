import { fetchActiveAds, fetchActiveSourceCount, fetchStoryClusters } from '@/lib/queries';
import { NewsFeedClient } from '@/components/NewsFeedClient';

export const dynamic = 'force-dynamic';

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
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <NewsFeedClient
        initialClusters={clusters}
        ads={ads}
        totalSources={totalSources}
        initialTab={initialTab}
      />
    </>
  );
}
