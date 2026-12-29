import { describe, expect, it } from 'vitest';
import { canonicalizeUrl, hashUrl } from '../src/lib/url';
import { normalizeToJamaica } from '../src/lib/time';
import { classifyArticle, detectParish } from '../src/lib/classify';
import { fingerprint, similarity, TEXT_MATCH_THRESHOLD } from '../src/lib/similarity';
import { neutralHeadlineFor, neutralSummaryFrom, neutralizeHeadline } from '../src/lib/neutral';
import { parseFeed } from '../src/fetchers/rss';
import { extractDateFromUrlOrText } from '../src/fetchers/html';
import { normalizeItems, supportsReverseChronEarlyStop, trimAtFirstExisting } from '../src/ingest';
import { assignCandidates, pickClusterImage, toWorkingClusters } from '../src/cluster';
import { normalizeImageUrl } from '../src/lib/image';
import {
  cleanSnippet,
  cleanTitle,
  fixCommonTextGlitches,
  isDuplicateOfTitle,
  isJunkHeadline,
  isPromotionalVideo,
} from '../src/lib/text';

describe('url canonicalization & hashing', () => {
  it('strips tracking parameters and normalizes protocol/trailing slash in hash', async () => {
    const a = canonicalizeUrl('http://www.nationwideradiojm.com/story-one/?utm_source=fb&fbclid=123&page=2#top');
    const b = canonicalizeUrl('https://nationwideradiojm.com/story-one?page=2&gclid=abc');
    expect(a).toBe('https://www.nationwideradiojm.com/story-one/?page=2');
    expect(b).toBe('https://nationwideradiojm.com/story-one?page=2');
    expect(await hashUrl(a!)).toBe(await hashUrl(b!));
  });
});

describe('Jamaica time normalization', () => {
  it('converts UTC timestamps to -05:00 without DST', () => {
    expect(normalizeToJamaica('Wed, 16 Dec 2026 20:57:56 +0000')).toBe('2026-12-16T15:57:56-05:00');
    expect(normalizeToJamaica('2026-07-04T12:00:00Z')).toBe('2026-07-04T07:00:00-05:00');
  });

  it('interprets zone-less ISO dates as Jamaica local time', () => {
    expect(normalizeToJamaica('2026-12-16T14:30:00', new Date('2026-12-16T22:00:00Z'))).toBe(
      '2026-12-16T14:30:00-05:00',
    );
  });
});

describe('classification & parish detection', () => {
  it('flags official JIS grant/programme notices as Government & Public Programs', () => {
    const cls = classifyArticle({
      title: 'HEART/NSTA Trust opens applications for 2027 skills training grants in Manchester',
      snippet: 'Applications are now open for eligible youth in Mandeville.',
      feedCategories: ['News'],
      isOfficialGovSource: true,
    });
    expect(cls.isGovProgram).toBe(true);
    expect(cls.category).toBe('Government & Public Programs');
    expect(cls.parish).toBe('Manchester');
  });

  it('distinguishes New Kingston (St. Andrew) from Kingston', () => {
    expect(detectParish('Traffic advisory issued for New Kingston corridor')).toBe('St. Andrew');
    expect(detectParish('Downtown Kingston market upgrade begins')).toBe('Kingston');
  });

  it('does not tag holiday lifestyle or JFB safety advisories as Crime & Courts or Gov Programs', () => {
    const xmas = classifyArticle({
      title: '25 Days of Christmas: What do Jamaicans love most about the festive season?',
      snippet: 'With the festive season in full swing, Jamaicans are busy shopping and making plans.',
      feedCategories: ['Crime & Courts'],
      isOfficialGovSource: false,
    });
    expect(xmas.category).toBe('General');

    const jfb = classifyArticle({
      title: 'JFB warns parents against unsafe Christmas toys',
      snippet: 'Speaking at a JIS Think Tank, the Jamaica Fire Brigade urged parents to check toy labels.',
      feedCategories: ['News'],
      isOfficialGovSource: true,
    });
    expect(jfb.category).toBe('General');
    expect(jfb.isGovProgram).toBe(false);
  });

  it('does not tag Manchester City/United or UK wire datelines as Manchester parish', () => {
    const sports = classifyArticle({
      title: "Donnarumma to be 'rested' after latest howler in Man City win",
      snippet: 'NEWCASTLE, United Kingdom (AFP) -- Manchester City goalkeeper Gianluigi Donnarumma will be rested.',
      feedCategories: ['Sports'],
      isOfficialGovSource: false,
    });
    expect(sports.parish).toBeNull();
    expect(detectParish('Manchester United beat Everton 2-0')).toBeNull();
    expect(detectParish('Heavy rain hits Manchester, England')).toBeNull();
  });

  it('does not misclassify tour bus crashes or fatal accidents as Business & Economy', () => {
    const crash = classifyArticle({
      title: 'Foreign national dies in tour bus crash in Coral Spring',
      snippet: 'A tourist died after a tour bus crash in Trelawny.',
      feedCategories: ['Business'],
      isOfficialGovSource: false,
    });
    expect(crash.category).toBe('General');
    expect(crash.parish).toBe('Trelawny');
  });
});

describe('text glitch safeguard, deduplication & clean truncation', () => {
  it('fixes Christmas -> Christians and Jamaica Fire Bridge typos', () => {
    expect(cleanTitle('JFB warns parents against unsafe Christians toys')).toBe(
      'JFB warns parents against unsafe Christmas toys',
    );
    expect(
      fixCommonTextGlitches(
        'With Christians shopping in full swing, the Jamaica Fire Bridge is warning parents.',
      ),
    ).toBe('With Christmas shopping in full swing, the Jamaica Fire Brigade is warning parents.');
  });

  it('deduplicates excerpts identical or >85% similar to headline', () => {
    expect(isDuplicateOfTitle('From fresh cuts to Christmas hams', 'From fresh cuts to Christmas hams')).toBe(true);
    expect(cleanSnippet('Water for Christmas', 300, 'Water for Christmas')).toBeNull();
    expect(
      neutralSummaryFrom('From fresh cuts to Christmas hams', 'From fresh cuts to Christmas hams'),
    ).toBeNull();
  });

  it('preserves abbreviations like St. and a.m. and never truncates mid-word', () => {
    const stJames =
      'Small businesses in St. James are to benefit from the Christmas Market in Montego Bay, which will continue until 2:00 a.m. on January 1, 2027. ' +
      'Mayor of Montego Bay and other municipal officials spoke at the launch ceremony about expanded vendor spaces and security arrangements for the holiday season.';
    const summary = neutralSummaryFrom(stJames, 'Small Businesses in St. James to Benefit from Christmas Market');
    expect(summary).toBe(
      'Small businesses in St. James are to benefit from the Christmas Market in Montego Bay, which will continue until 2:00 a.m. on January 1, 2027.',
    );

    const longWord = 'Officials are acting on behalf of the Chamber of Commerce across several parishes in Jamaica ' + 'word '.repeat(60);
    const truncated = cleanSnippet(longWord, 110);
    expect(truncated).not.toMatch(/\bCh…$/);
    expect(truncated?.endsWith('…')).toBe(true);
  });
});

describe('similarity & neutral clustering', () => {
  it('matches cross-outlet headlines about the same event', () => {
    const a = fingerprint('BREAKING: Five killed in four-vehicle crash in Mammee Bay, St Ann - Observer');
    const b = fingerprint('Five people dead following Mammee Bay multi-vehicle collision');
    expect(similarity(a, b)).toBeGreaterThanOrEqual(TEXT_MATCH_THRESHOLD);
  });

  it('strips outlet framing and loaded verbs', () => {
    expect(neutralizeHeadline('BREAKING: Golding SLAMS Holness over budget! - Nationwide 90FM')).toBe(
      'Golding criticises Holness over budget',
    );
    const chosen = neutralHeadlineFor([
      'SHOCKING! Crawford blasts Golding in fiery letter - Nationwide',
      'Damion Crawford to challenge Mark Golding for PNP presidency',
    ]);
    expect(chosen).not.toContain('SHOCKING');
  });

  it('clusters matching candidates and increments distinct source count', () => {
    const clusters = toWorkingClusters([]);
    const candidates = [
      {
        sourceId: 'src-1',
        sourceSlug: 'observer',
        title: 'Five killed in four-vehicle crash in Mammee Bay, St Ann',
        canonicalUrl: 'https://www.jamaicaobserver.com/crash-1',
        urlHash: 'h1',
        snippet: 'Five people died in a four-vehicle crash in Mammee Bay, St Ann.',
        imageUrl: null,
        videoUrl: null,
        publishedAt: '2026-12-16T15:00:00-05:00',
        category: 'General' as const,
        parish: 'St. Ann',
        isGovProgram: false,
      },
      {
        sourceId: 'src-2',
        sourceSlug: 'nationwide',
        title: 'Five dead following Mammee Bay four-vehicle crash in St Ann',
        canonicalUrl: 'https://nationwideradiojm.com/crash-1',
        urlHash: 'h2',
        snippet: 'Police confirm five fatalities in Mammee Bay.',
        imageUrl: null,
        videoUrl: null,
        publishedAt: '2026-12-16T15:15:00-05:00',
        category: 'General' as const,
        parish: 'St. Ann',
        isGovProgram: false,
      },
    ];
    const map = assignCandidates(clusters, candidates);
    expect(map.get('h1')).toBe(map.get('h2'));
    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.sourceCount).toBe(2);
  });
});

describe('RSS parser', () => {
  it('parses RSS 2.0 items cleanly and rejects HTML pages', () => {
    const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>Test</title><item><title>Test &amp; Story</title><link>https://example.com/a</link><pubDate>Wed, 16 Dec 2026 20:00:00 +0000</pubDate><description><![CDATA[<p>Hello Jamaica</p>]]></description><category>News</category></item></channel></rss>`;
    const items = parseFeed(xml);
    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe('Test & Story');
    expect(() => parseFeed('<!doctype html><html><body>SPA</body></html>')).toThrow();
  });

  it('picks largest media:content width and skips junk/small images', () => {
    const xml = `<?xml version="1.0"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>T</title><item><title>Story</title><link>https://example.com/post</link><media:content url="https://example.com/small.jpg" width="300" medium="image"/><media:content url="https://example.com/large.jpg" width="1200" medium="image"/></item><item><title>Story 2</title><link>https://example.com/post2</link><description><![CDATA[<img src="/logo.png" width="400"/><img src="/pixel.gif" width="1"/><img src="/uploads/photo.jpg" width="800"/>]]></description></item></channel></rss>`;
    const items = parseFeed(xml);
    expect(items[0]?.imageUrl).toBe('https://example.com/large.jpg');
    expect(items[1]?.imageUrl).toBe('https://example.com/uploads/photo.jpg');
    expect(normalizeImageUrl('/img/avatar.png', 'https://example.com')).toBeNull();
    expect(normalizeImageUrl('https://cdn.muckrack.com/photo.jpg', 'https://example.com')).toBeNull();
    expect(normalizeImageUrl('//cdn.example.com/pic.jpg', 'https://example.com')).toBe('https://cdn.example.com/pic.jpg');
  });

  it('parses YouTube channel Atom feeds with video_url and thumbnail', () => {
    const ytXml = `<?xml version="1.0" encoding="UTF-8"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom"><title>JIS Jamaica</title><entry><yt:videoId>dQw4w9WgXcQ</yt:videoId><title>JIS News Update</title><link rel="alternate" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"/><published>2026-12-16T18:00:00+00:00</published><media:group><media:thumbnail url="https://i2.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"/><media:description>Official update.</media:description></media:group></entry></feed>`;
    const items = parseFeed(ytXml);
    expect(items).toHaveLength(1);
    expect(items[0]?.videoUrl).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(items[0]?.imageUrl).toBe('https://i2.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });

  it('rejects date-only / junk headlines, prevents date-only clustering, and prefers non-video thumbnails', () => {
    expect(isJunkHeadline('Wednesday, December 16, 2026')).toBe(true);
    expect(isJunkHeadline('Page 2 - Observer')).toBe(true);
    expect(isJunkHeadline('Super Lotto results for Wednesday')).toBe(true);
    expect(isJunkHeadline('Bank of Jamaica holds policy rate steady')).toBe(false);

    const a = fingerprint('Bank of Jamaica policy update Wednesday, December 16, 2026');
    const b = fingerprint('JIS announces scholarship programme Wednesday, December 16, 2026');
    expect(similarity(a, b)).toBeLessThan(TEXT_MATCH_THRESHOLD);

    const img = pickClusterImage([
      { title: 'TVJ Video', sourceId: 'yt', category: 'General', snippet: null, imageUrl: 'https://i.ytimg.com/vi/abc/hqdefault.jpg', videoUrl: 'https://www.youtube.com/watch?v=abc' },
      { title: 'Observer Article', sourceId: 'obs', category: 'General', snippet: null, imageUrl: 'https://observer.com/photo.jpg', videoUrl: null },
    ]);
    expect(img).toBe('https://observer.com/photo.jpg');
  });

  it('skips promotional videos and unmatched video-only items while attaching matching videos', () => {
    expect(isPromotionalVideo('Hermanos Vazquez Furniture Sale - Commercial', null)).toBe(true);
    expect(isPromotionalVideo('Nationwide the week that was pt.1', null)).toBe(true);
    expect(isPromotionalVideo('Prime Minister addresses NHT housing expansion', null)).toBe(false);

    const clusters = toWorkingClusters([]);
    const map = assignCandidates(clusters, [
      {
        sourceId: 'src-jis',
        sourceSlug: 'jis',
        title: 'Prime Minister addresses NHT housing expansion in St James',
        canonicalUrl: 'https://jis.gov.jm/nht-st-james',
        urlHash: 'art-1',
        snippet: 'Housing expansion announced.',
        imageUrl: 'https://jis.gov.jm/photo.jpg',
        videoUrl: null,
        isVideoOnlySource: false,
        publishedAt: '2026-12-16T18:00:00-05:00',
        category: 'Government & Public Programs',
        parish: 'St. James',
        isGovProgram: true,
      },
      {
        sourceId: 'src-yt',
        sourceSlug: 'jis-yt',
        title: 'Prime Minister addresses NHT housing expansion in St James',
        canonicalUrl: 'https://www.youtube.com/watch?v=abc12345',
        urlHash: 'vid-match',
        snippet: null,
        imageUrl: 'https://i.ytimg.com/vi/abc12345/hqdefault.jpg',
        videoUrl: 'https://www.youtube.com/watch?v=abc12345',
        isVideoOnlySource: true,
        publishedAt: '2026-12-16T18:30:00-05:00',
        category: 'General',
        parish: null,
        isGovProgram: false,
      },
      {
        sourceId: 'src-yt',
        sourceSlug: 'tvj-yt',
        title: 'Random unrelated show upload',
        canonicalUrl: 'https://www.youtube.com/watch?v=zzz99999',
        urlHash: 'vid-unmatched',
        snippet: null,
        imageUrl: 'https://i.ytimg.com/vi/zzz99999/hqdefault.jpg',
        videoUrl: 'https://www.youtube.com/watch?v=zzz99999',
        isVideoOnlySource: true,
        publishedAt: '2026-12-16T19:00:00-05:00',
        category: 'General',
        parish: null,
        isGovProgram: false,
      },
    ]);

    expect(map.has('art-1')).toBe(true);
    expect(map.get('vid-match')).toBe(map.get('art-1'));
    expect(map.has('vid-unmatched')).toBe(false);
    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.hasVideo).toBe(true);
    expect(clusters[0]?.imageUrl).toBe('https://jis.gov.jm/photo.jpg');
  });

  it('skips WordPress default posts and enforces 30d/90d max ingestion age', async () => {
    expect(isJunkHeadline('Hello world!')).toBe(true);
    expect(isJunkHeadline('Sample Page')).toBe(true);
    expect(isJunkHeadline('Welcome post', 'Welcome to WordPress. This is your first post. Edit or delete it.')).toBe(true);

    const now = new Date('2026-12-16T23:00:00Z');
    const items = [
      { title: 'Recent news story today', url: 'https://example.com/1', snippet: null, publishedRaw: '2026-12-10T12:00:00Z', feedCategories: [] },
      { title: 'Old 45-day general news', url: 'https://example.com/2', snippet: null, publishedRaw: '2026-11-01T12:00:00Z', feedCategories: [] },
      { title: 'Old 120-day gov notice', url: 'https://jis.gov.jm/3', snippet: null, publishedRaw: '2026-08-15T12:00:00Z', feedCategories: [] },
    ];
    const gen = await normalizeItems({ id: '1', slug: 'observer', feed_url: 'https://example.com', is_official_gov: false }, items, 10, now);
    expect(gen.map((c) => c.title)).toEqual(['Recent news story today']);

    const gov = await normalizeItems({ id: '2', slug: 'jis', feed_url: 'https://jis.gov.jm', is_official_gov: true }, items, 10, now);
    expect(gov.map((c) => c.title)).toEqual(['Recent news story today', 'Old 45-day general news']);

    expect(cleanSnippet('PR_2026_12_Budget_Updated.pdf')).toBeNull();
    expect(cleanSnippet('MOFPS_Release_Updated')).toBeNull();
  });

  it('applies safe early-stop only on reverse-chronological non-gov RSS feeds', () => {
    expect(supportsReverseChronEarlyStop({ ingestion_type: 'rss', is_official_gov: false })).toBe(true);
    expect(supportsReverseChronEarlyStop({ ingestion_type: 'rss', is_official_gov: true })).toBe(false);
    expect(supportsReverseChronEarlyStop({ ingestion_type: 'html_scrape', is_official_gov: false })).toBe(false);
    expect(supportsReverseChronEarlyStop({ ingestion_type: 'wp_json', is_official_gov: false })).toBe(false);

    const mk = (urlHash: string) => ({
      sourceId: 's1',
      sourceSlug: 'observer',
      title: 'Story ' + urlHash,
      canonicalUrl: 'https://example.com/' + urlHash,
      urlHash,
      snippet: null,
      imageUrl: null,
      videoUrl: null,
      publishedAt: '2026-12-28T10:00:00-05:00',
      category: 'General' as const,
      parish: null,
      isGovProgram: false,
    });
    const candidates = [mk('new-1'), mk('seen-2'), mk('new-after-pinned')];
    const existing = new Set(['seen-2']);

    expect(trimAtFirstExisting(candidates, existing, true).map((c) => c.urlHash)).toEqual(['new-1']);
    expect(trimAtFirstExisting(candidates, existing, false).map((c) => c.urlHash)).toEqual([
      'new-1',
      'new-after-pinned',
    ]);
  });
});

describe('weather & disaster sources, video tagging, and deduplication', () => {
  it('classifies weather keywords including trough, tropical, meteorological, and weather alerts', () => {
    const trough = classifyArticle({
      title: 'Evening Update',
      snippet: 'A trough is expected to bring increased rainfall across eastern parishes.',
      feedCategories: [],
      isOfficialGovSource: false,
      isVideoSource: true,
    });
    expect(trough.category).toBe('Weather & Disaster');

    const met = classifyArticle({
      title: 'Meteorological Service issues flash flood watch for Jamaica',
      snippet: 'Heavy rainfall and tropical wave conditions expected.',
      feedCategories: ['News'],
      isOfficialGovSource: true,
    });
    expect(met.category).toBe('Weather & Disaster');
    expect(met.isGovProgram).toBe(false);
  });

  it('maps jis-weather, odpem, metservice, and weather-jamaica-yt directly to Weather & Disaster and deduplicates URLs', async () => {
    const now = new Date('2026-12-29T14:00:00Z');
    const items = [
      {
        title: 'Morant Bay Mayor Urges Caution Amid Adverse Weather',
        url: 'https://jis.gov.jm/morant-bay-adverse-weather/?utm_source=rss',
        snippet: 'Residents urged to monitor conditions.',
        publishedRaw: '2026-12-29T12:00:00Z',
        feedCategories: ['News'],
      },
      {
        title: 'Morant Bay Mayor Urges Caution Amid Adverse Weather',
        url: 'https://jis.gov.jm/morant-bay-adverse-weather',
        snippet: 'Duplicate URL with different query/trailing slash.',
        publishedRaw: '2026-12-29T12:00:00Z',
        feedCategories: ['News'],
      },
    ];

    const jisWeather = await normalizeItems(
      { id: 's-jis-w', slug: 'jis-weather', feed_url: 'https://jis.gov.jm/category/weather-and-climate-change/feed/', is_official_gov: true },
      items,
      10,
      now,
    );
    expect(jisWeather).toHaveLength(1);
    expect(jisWeather[0]?.category).toBe('Weather & Disaster');

    const odpem = await normalizeItems(
      { id: 's-odpem', slug: 'odpem', feed_url: 'https://www.odpem.gov.jm/weather-alert/', is_official_gov: true },
      [{ title: 'Bulletin #21: Flash Flood Watch', url: 'https://www.odpem.gov.jm/bulletin-21', snippet: null, publishedRaw: '2026-12-29T12:00:00Z', feedCategories: [] }],
      10,
      now,
    );
    expect(odpem[0]?.category).toBe('Weather & Disaster');

    const ytWeather = await normalizeItems(
      {
        id: 's-wj-yt',
        slug: 'weather-jamaica-yt',
        feed_url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCfS5_X4LiZJV5vq6z7itypA',
        is_official_gov: false,
      },
      [
        {
          title: 'May Pen Live Camera 24/7 | Clarendon Street Cam',
          url: 'https://www.youtube.com/watch?v=FfRQelOO7K0',
          snippet: 'Live weather and street view.',
          imageUrl: 'https://i.ytimg.com/vi/FfRQelOO7K0/hqdefault.jpg',
          videoUrl: 'https://www.youtube.com/watch?v=FfRQelOO7K0',
          publishedRaw: '2026-12-29T12:00:00Z',
          feedCategories: ['Videos'],
        },
      ],
      10,
      now,
    );
    expect(ytWeather).toHaveLength(1);
    expect(ytWeather[0]?.category).toBe('Weather & Disaster');
    expect(ytWeather[0]?.videoUrl).toBe('https://www.youtube.com/watch?v=FfRQelOO7K0');
    expect(ytWeather[0]?.isVideoOnlySource).toBe(true);
  });

  it('creates standalone clusters for Weather & Disaster videos while skipping other unmatched videos', () => {
    const clusters = toWorkingClusters([]);
    const map = assignCandidates(clusters, [
      {
        sourceId: 'src-wj',
        sourceSlug: 'weather-jamaica-yt',
        title: 'May Pen Live Camera 24/7',
        canonicalUrl: 'https://www.youtube.com/watch?v=FfRQelOO7K0',
        urlHash: 'wj-1',
        snippet: null,
        imageUrl: 'https://i.ytimg.com/vi/FfRQelOO7K0/hqdefault.jpg',
        videoUrl: 'https://www.youtube.com/watch?v=FfRQelOO7K0',
        isVideoOnlySource: true,
        publishedAt: '2026-12-29T12:00:00-05:00',
        category: 'Weather & Disaster',
        parish: 'Clarendon',
        isGovProgram: false,
      },
      {
        sourceId: 'src-tvj',
        sourceSlug: 'tvj-yt',
        title: 'Met Service issues drought & rainfall update',
        canonicalUrl: 'https://www.youtube.com/watch?v=tvj12345',
        urlHash: 'tvj-w1',
        snippet: 'Meteorological Service warns of dry spell.',
        imageUrl: 'https://i.ytimg.com/vi/tvj12345/hqdefault.jpg',
        videoUrl: 'https://www.youtube.com/watch?v=tvj12345',
        isVideoOnlySource: true,
        publishedAt: '2026-12-29T12:10:00-05:00',
        category: 'Weather & Disaster',
        parish: null,
        isGovProgram: false,
      },
      {
        sourceId: 'src-tvj',
        sourceSlug: 'tvj-yt',
        title: 'Unmatched entertainment clip',
        canonicalUrl: 'https://www.youtube.com/watch?v=tvj99999',
        urlHash: 'tvj-other',
        snippet: null,
        imageUrl: 'https://i.ytimg.com/vi/tvj99999/hqdefault.jpg',
        videoUrl: 'https://www.youtube.com/watch?v=tvj99999',
        isVideoOnlySource: true,
        publishedAt: '2026-12-29T12:20:00-05:00',
        category: 'General',
        parish: null,
        isGovProgram: false,
      },
    ]);

    expect(map.has('wj-1')).toBe(true);
    expect(map.has('tvj-w1')).toBe(true);
    expect(map.has('tvj-other')).toBe(false);
    expect(clusters).toHaveLength(2);
    expect(clusters.every((c) => c.category === 'Weather & Disaster' && c.hasVideo)).toBe(true);
  });

  it('extracts dates from ODPEM URLs/text, drops undated HTML scrapes, and enforces 7d max age on ODPEM', async () => {
    expect(
      extractDateFromUrlOrText(
        'https://www.odpem.gov.jm/wp-content/uploads/2024/07/immediate_release_july_3.pdf',
        'Immediate Release July 3',
        '',
      ),
    ).toBe('2024-07-03');

    const now = new Date('2026-12-29T19:00:00Z');
    const out = await normalizeItems(
      {
        id: 's-odpem',
        slug: 'odpem',
        feed_url: 'https://www.odpem.gov.jm/weather-alert/',
        is_official_gov: true,
        ingestion_type: 'html_scrape',
      },
      [
        {
          title: 'Immediate Release July 3',
          url: 'https://www.odpem.gov.jm/wp-content/uploads/2024/07/immediate_release_july_3.pdf',
          snippet: null,
          publishedRaw: '2024-07-03',
          feedCategories: [],
        },
        {
          title: 'Undated Weather Bulletin Item',
          url: 'https://www.odpem.gov.jm/bulletin-unknown',
          snippet: null,
          publishedRaw: null,
          feedCategories: [],
        },
        {
          title: 'ODPEM Flash Flood Advisory Issued',
          url: 'https://www.odpem.gov.jm/2026/12/28/flash-flood-advisory',
          snippet: null,
          publishedRaw: '2026-12-28T15:00:00Z',
          feedCategories: [],
        },
      ],
      10,
      now,
      { requireDate: true },
    );

    expect(out).toHaveLength(1);
    expect(out[0]?.title).toBe('ODPEM Flash Flood Advisory Issued');
  });
});
