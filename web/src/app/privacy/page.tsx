import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — My Jamaica News Feed',
  description:
    'Privacy policy for My Jamaica News Feed covering Google Analytics 4 (GA4), local preferences, push notifications, and external publisher links.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#0A0A0A] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141414] px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-[#FED100]/40 hover:text-white"
          >
            ← Back to Feed
          </Link>
        </div>

        <article className="space-y-6 rounded-3xl border border-white/10 bg-[#141414] p-6 sm:p-8">
          <header className="space-y-2 border-b border-white/10 pb-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FED100]">
              Legal &amp; Data
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-white">Privacy Policy</h1>
          </header>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
            <h2 className="text-base font-semibold text-[#FED100]">1. What We Collect</h2>
            <p>
              We use <strong className="text-white">Google Analytics 4 (GA4)</strong> to understand
              aggregate traffic, popular categories, and outbound clicks (using cookies and
              analytics identifiers). We do <strong className="text-white">not</strong> sell
              personal data or require user accounts to read the news.
            </p>
            <p>
              Your saved stories, home parish selection, and muted categories or outlets are stored
              locally in your browser (<code className="text-zinc-200">localStorage</code>).
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
            <h2 className="text-base font-semibold text-[#FED100]">2. How to Opt Out</h2>
            <p>
              You can block or clear cookies at any time in your browser settings, or install the{' '}
              <a
                href="https://tools.google.com/dlpage/gaoptout"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#FED100] underline-offset-4 hover:underline"
              >
                Google Analytics Opt-out Browser Add-on
              </a>
              .
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
            <h2 className="text-base font-semibold text-[#FED100]">3. Third-Party Links</h2>
            <p>
              Headlines and thumbnails link out to original Jamaican news publishers and public
              agencies, whose own privacy policies apply once you leave our site.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
            <h2 className="text-base font-semibold text-[#FED100]">4. Contact</h2>
            <p>
              Have questions about privacy or data handling? Reach us anytime via our{' '}
              <Link
                href="/feedback"
                className="font-semibold text-[#FED100] underline-offset-4 hover:underline"
              >
                Feedback page
              </Link>{' '}
              or email{' '}
              <a
                href="mailto:876mediaent@gmail.com"
                className="font-semibold text-[#FED100] underline-offset-4 hover:underline"
              >
                876mediaent@gmail.com
              </a>
              .
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
