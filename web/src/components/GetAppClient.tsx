'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { COMMUNITY_CHANNELS } from '@/lib/community';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function GetAppClient() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [platformTab, setPlatformTab] = useState<'ios' | 'android'>('android');

  useEffect(() => {
    if (typeof window === 'undefined') return;

    queueMicrotask(() => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
      setIsStandalone(standalone);

      if (/iPad|iPhone|iPod/.test(window.navigator.userAgent || '')) {
        setPlatformTab('ios');
      }
    });

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstalled(true);
      setInstallPrompt(null);
    }
  };

  const { whatsapp, telegram, reddit } = COMMUNITY_CHANNELS;

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-10 sm:py-14">
      <div className="space-y-6 rounded-3xl border border-white/[0.08] bg-white/[0.035] p-6 text-center shadow-2xl backdrop-blur-md sm:p-8">
        {/* Hero Brand Slot (ready for future animated / WebAR logo swap) */}
        <div className="flex flex-col items-center">
          <div
            id="brand-logo-slot"
            className="mb-4 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#060708] shadow-xl shadow-[#009B3A]/20 ring-2 ring-[#FED100]/40"
          >
            <img
              src="/logo-icon.png"
              alt="My Jamaica News Feed logo"
              width={96}
              height={96}
              fetchPriority="high"
              className="h-full w-full scale-110 object-cover"
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            My Jamaica News Feed
          </h1>
          <p className="mt-1 text-sm font-semibold text-[#FED100]">News From Yaad</p>
          <p className="mt-3 max-w-md text-xs leading-relaxed text-zinc-300 sm:text-sm">
            Free. Fast. No app store needed. Get Jamaica&apos;s top headlines straight on your home
            screen.
          </p>
        </div>

        {/* Smart PWA Install Card */}
        <section
          aria-label="Install app"
          className="rounded-2xl border border-white/[0.08] bg-[#0a0c10]/80 p-4 text-left sm:p-5"
        >
          {isStandalone || installed ? (
            <div className="space-y-3 text-center">
              <p className="text-sm font-semibold text-emerald-300">
                You&apos;re already using the app!
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-5 py-2.5 text-xs font-bold text-[#060708] shadow-md transition hover:brightness-110"
              >
                Open News Feed →
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {installPrompt && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#009B3A] to-emerald-400 px-5 py-3 text-sm font-bold text-[#0A0A0A] shadow-lg shadow-[#009B3A]/30 ring-1 ring-[#FED100]/40 transition hover:brightness-110"
                >
                  Install App
                </button>
              )}

              <div className="flex rounded-xl bg-white/[0.04] p-1">
                <button
                  type="button"
                  onClick={() => setPlatformTab('ios')}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    platformTab === 'ios'
                      ? 'bg-[#FED100] text-[#060708]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  iPhone (Safari)
                </button>
                <button
                  type="button"
                  onClick={() => setPlatformTab('android')}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    platformTab === 'android'
                      ? 'bg-[#009B3A] text-[#0A0A0A]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Android (Chrome/Edge)
                </button>
              </div>

              {platformTab === 'ios' ? (
                <ol className="space-y-2 text-xs leading-relaxed text-zinc-300">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FED100]/20 text-[11px] font-bold text-[#FED100]">
                      1
                    </span>
                    <span>
                      Tap the <strong className="text-white">Share</strong> icon at the bottom of
                      Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FED100]/20 text-[11px] font-bold text-[#FED100]">
                      2
                    </span>
                    <span>
                      Tap <strong className="text-white">Add to Home Screen</strong>.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2 text-xs leading-relaxed text-zinc-300">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-bold text-emerald-300">
                      1
                    </span>
                    <span>
                      Tap the <strong className="text-white">menu (⋮)</strong> icon in your
                      browser.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-bold text-emerald-300">
                      2
                    </span>
                    <span>
                      Tap <strong className="text-white">Install app</strong> or{' '}
                      <strong className="text-white">Add to Home screen</strong>.
                    </span>
                  </li>
                </ol>
              )}
            </div>
          )}
        </section>

        {/* Community Channels */}
        <section aria-label="Community channels" className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Join Our Broadcast Channels
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <a
              href={whatsapp.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-500/25"
            >
              WhatsApp Channel
            </a>
            <a
              href={telegram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:border-sky-400/60 hover:bg-sky-500/25"
            >
              Telegram Channel
            </a>
            <a
              href={reddit.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:border-amber-400/60 hover:bg-amber-500/25"
            >
              Reddit
            </a>
          </div>
        </section>

        <div className="pt-1">
          <Link
            href="/"
            className="text-xs font-medium text-zinc-400 underline-offset-4 transition hover:text-[#FED100] hover:underline"
          >
            Go straight to the feed →
          </Link>
        </div>
      </div>
    </main>
  );
}
