import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — My Jamaica News Feed',
  description:
    'Privacy policy for My Jamaica News Feed covering local preferences, analytics, push notifications, and external links.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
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
            Legal &amp; Data
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white">Privacy Policy</h1>
        </header>

        <section className="space-y-3 text-sm leading-relaxed text-zinc-300">
          <p>
            My Jamaica News Feed is built to be used without creating an account. We collect the
            minimum data needed to keep the service fast and reliable.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-semibold text-white">1. Local Preferences &amp; Cookies</h2>
          <p>
            Your saved stories, home parish selection, and muted categories or outlets are stored
            locally in your browser (<code className="text-zinc-200">localStorage</code>) and are
            never tied to a personal profile. Standard server logs or privacy-friendly analytics may
            record aggregate page views and performance metrics.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-semibold text-white">2. Browser Push Notifications</h2>
          <p>
            If you opt into Browser Alerts, your browser generates a Web Push subscription endpoint
            and encryption keys (<code className="text-zinc-200">p256dh</code> and{' '}
            <code className="text-zinc-200">auth</code>), which we store alongside your chosen alert
            scope (all breaking news or official government notices) and optional parish filter. You
            can turn alerts off at any time from the Alerts menu or your browser settings, which
            deletes your subscription.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-base font-semibold text-white">3. External Links</h2>
          <p>
            Clicking any news source or official notice opens the third-party publisher&apos;s
            website in a new tab. Those external sites operate under their own privacy policies and
            cookie practices.
          </p>
        </section>
      </article>
    </main>
  );
}
