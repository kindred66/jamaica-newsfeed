import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About & Editorial Policy — My Jamaica News Feed',
  description:
    'Learn how My Jamaica News Feed aggregates Jamaican news, government notices, and public alerts with neutral summaries and direct publisher attribution.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8 sm:py-12">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
        >
          ← Back to Feed
        </Link>
      </div>

      <article className="space-y-5 rounded-3xl border border-white/[0.08] bg-white/[0.035] p-6 backdrop-blur-md sm:p-8">
        <div className="flex justify-center border-b border-white/[0.08] pb-5">
          <img
            src="/logo-full.png"
            alt="My Jamaica News Feed — Independent News & Gov Alerts"
            width={192}
            height={192}
            className="h-40 w-auto object-contain sm:h-48"
          />
        </div>

        <header className="space-y-2 border-b border-white/[0.08] pb-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#FED100]">
            Editorial Policy
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            About My Jamaica News Feed
          </h1>
        </header>

        <section className="space-y-3 text-sm leading-relaxed text-zinc-300">
          <p>
            <strong className="text-white">My Jamaica News Feed</strong> is an independent Jamaican
            news aggregator and public-notice tracker. We are{' '}
            <strong className="text-white">not affiliated with the Government of Jamaica</strong>,
            any political party, or any newsroom.
          </p>
          <p>
            Our automated pipeline gathers publicly available RSS feeds and public notices from
            Jamaican media outlets, statutory bodies, ministries, and the Jamaica Constabulary Force
            (JCF), groups related reports into neutral story clusters, and links directly to the
            original publishers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-semibold text-white">How Attribution Works</h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>We never host full article text or bypass paywalls.</li>
            <li>
              Every story card displays clickable outlet pills that send readers straight to the
              original publisher&apos;s website or video report.
            </li>
            <li>
              Multi-source clusters include a &ldquo;Compare headlines&rdquo; drawer so readers can
              inspect how different outlets frame the same event.
            </li>
          </ul>
        </section>
      </article>
    </main>
  );
}
