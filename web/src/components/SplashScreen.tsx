'use client';

import { useEffect, useState } from 'react';

const SPLASH_KEY = 'mjnf_splash_shown_v1';

export function SplashScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      queueMicrotask(() => setVisible(false));
      return;
    }

    let alreadyShown = false;
    try {
      alreadyShown = window.sessionStorage.getItem(SPLASH_KEY) === '1';
      if (!alreadyShown) {
        window.sessionStorage.setItem(SPLASH_KEY, '1');
      }
    } catch {
      // ignore storage errors
    }

    if (alreadyShown) {
      queueMicrotask(() => setVisible(false));
      return;
    }

    const timer = window.setTimeout(() => setVisible(false), 1280);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="splash-overlay fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0A0A0A] px-6"
    >
      <div className="relative flex flex-col items-center text-center">
        {/* Soft Jamaican gold & emerald radial glow */}
        <div
          className="splash-glow pointer-events-none absolute -top-6 h-40 w-40 rounded-full blur-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(254,209,0,0.28) 0%, rgba(0,155,58,0.26) 55%, transparent 78%)',
          }}
        />

        <div className="splash-logo relative mb-4 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#060708] shadow-2xl ring-2 ring-[#FED100]/40">
          <img
            src="/logo-icon.png"
            alt=""
            width={96}
            height={96}
            className="h-full w-full scale-110 object-cover"
          />
        </div>

        <p className="splash-title text-xl font-bold tracking-tight text-white sm:text-2xl">
          My Jamaica News Feed
        </p>
        <p className="splash-tagline mt-1 text-xs font-semibold tracking-wide text-[#FED100] sm:text-sm">
          News From Yaad
        </p>
      </div>
    </div>
  );
}
