import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page Not Found — My Jamaica News Feed',
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <span className="rounded-full bg-[#FED100]/15 px-3 py-1 text-xs font-bold text-[#FED100] ring-1 ring-[#FED100]/30">
        404
      </span>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-zinc-400">
        That link may have moved or been removed. Head back to the live Jamaica feed.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-[40px] items-center justify-center rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-6 py-2.5 text-xs font-bold text-[#060708] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
      >
        Back to News Feed
      </Link>
    </main>
  );
}
