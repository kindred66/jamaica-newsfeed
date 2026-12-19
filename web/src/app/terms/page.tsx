import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Use & Takedown Notice — My Jamaica News Feed',
  description:
    'Terms of use, fair use attribution policy, and takedown or correction contact information for My Jamaica News Feed.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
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
        <header className="space-y-2 border-b border-white/[0.08] pb-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#FED100]">
            Terms &amp; Attribution
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Terms of Use &amp; Takedown Notice
          </h1>
        </header>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-semibold text-white">1. Fair Use &amp; Source Links</h2>
          <p>
            My Jamaica News Feed displays headlines, brief descriptive excerpts, and direct links
            back to original Jamaican newsrooms and public agencies for informational discovery under
            fair use. All trademarks, headlines, thumbnails, and linked articles remain the property
            of their respective publishers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-semibold text-white">2. Accuracy &amp; Availability</h2>
          <p>
            Automated summaries and classifications are provided on an &ldquo;as is&rdquo; basis for
            convenience. Always verify critical details—especially government deadlines, emergency
            advisories, and legal notices—directly on the linked official source.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-semibold text-white">
            3. Takedown &amp; Correction Requests
          </h2>
          <p>
            If you are a publisher, copyright holder, or public official and would like an item
            corrected, unlinked, or removed, please email{' '}
            <a
              href="mailto:876mediaent@gmail.com"
              className="font-semibold text-[#FED100] underline-offset-4 hover:underline"
            >
              876mediaent@gmail.com
            </a>{' '}
            with the URL and details, and we will review and act promptly.
          </p>
        </section>
      </article>
    </main>
  );
}
