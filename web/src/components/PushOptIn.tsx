'use client';

import { useEffect, useState } from 'react';
import { ALL_PARISHES } from '@/lib/preferences';

const ALERT_PREFS_KEY = 'ja_news_push_prefs_v1';

interface StoredAlertPrefs {
  govOnly: boolean;
  parishFilter: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export function PushOptIn() {
  const [supported, setSupported] = useState(false);
  const [isIosNeedsInstall, setIsIosNeedsInstall] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [govOnly, setGovOnly] = useState(false);
  const [parishFilter, setParishFilter] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    queueMicrotask(() => {
      try {
        const saved = window.localStorage.getItem(ALERT_PREFS_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<StoredAlertPrefs>;
          if (typeof parsed.govOnly === 'boolean') setGovOnly(parsed.govOnly);
          if (typeof parsed.parishFilter === 'string') setParishFilter(parsed.parishFilter);
        }
      } catch {
        // ignore storage errors
      }

      const ua = window.navigator.userAgent || '';
      const isIos = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
      if (isIos && !isStandalone) {
        setIsIosNeedsInstall(true);
      }
    });

    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});

    if (!('PushManager' in window) || !('Notification' in window)) return;

    navigator.serviceWorker.ready
      .then((reg) => {
        setSupported(true);
        return reg.pushManager.getSubscription();
      })
      .then((sub) => setSubscribed(Boolean(sub)))
      .catch(() => {});
  }, []);

  const persistPrefs = (nextGovOnly: boolean, nextParish: string) => {
    try {
      window.localStorage.setItem(
        ALERT_PREFS_KEY,
        JSON.stringify({ govOnly: nextGovOnly, parishFilter: nextParish }),
      );
    } catch {
      // ignore
    }
  };

  const syncSubscription = async (
    sub: PushSubscription,
    nextGovOnly: boolean,
    nextParish: string,
  ) => {
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        gov_only: nextGovOnly,
        parish_filter: nextParish || null,
        topics: nextGovOnly ? ['gov'] : ['breaking', 'gov'],
      }),
    });
    if (!res.ok) throw new Error('Failed to save subscription');
  };

  const togglePush = async () => {
    if (!vapidPublicKey) {
      setStatusMsg('Push keys not configured');
      return;
    }
    if (!supported) {
      setStatusMsg('Browser alerts not supported here');
      return;
    }

    setBusy(true);
    setStatusMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();

      if (existing) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        await existing.unsubscribe();
        setSubscribed(false);
        setStatusMsg('Browser alerts turned off.');
      } else {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          setStatusMsg('Permission denied in browser settings.');
          return;
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
        await syncSubscription(sub, govOnly, parishFilter);
        setSubscribed(true);
        setStatusMsg('Browser alerts enabled!');
      }
    } catch {
      setStatusMsg('Could not update alerts.');
    } finally {
      setBusy(false);
    }
  };

  const handleFilterChange = async (nextGovOnly: boolean, nextParish: string) => {
    setGovOnly(nextGovOnly);
    setParishFilter(nextParish);
    persistPrefs(nextGovOnly, nextParish);

    if (!subscribed || !supported) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await syncSubscription(existing, nextGovOnly, nextParish);
        setStatusMsg('Alert preferences saved.');
      }
    } catch {
      setStatusMsg('Failed to update filter.');
    } finally {
      setBusy(false);
    }
  };

  // Always render the Alerts button so users can see it across all browsers/webviews

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setStatusMsg(null);
          setOpen(true);
        }}
        className={
          subscribed
            ? 'inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/30 sm:px-3'
            : 'inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1.5 text-xs font-semibold text-zinc-200 ring-1 ring-white/10 transition hover:bg-white/[0.12] hover:text-white sm:px-3'
        }
        aria-label={subscribed ? 'Browser Alerts On' : 'Browser Alerts'}
        title="Get browser alerts for breaking news and Government Programs"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        <span className="hidden sm:inline">{subscribed ? 'Alerts On' : 'Alerts'}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="push-alerts-title"
            className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#0d1014] p-5 text-zinc-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id="push-alerts-title" className="text-base font-bold text-white">
                Browser Alerts
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close alerts modal"
                className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="mb-4 text-xs text-zinc-400">
              Get instant breaking news, JCF notices, and official Jamaican government program alerts directly in your browser.
            </p>

            {isIosNeedsInstall && (
              <p className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                On iPhone, tap Share → Add to Home Screen first to enable alerts.
              </p>
            )}

            {!supported && !isIosNeedsInstall && (
              <p className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Browser push alerts are not supported in this browser window. Open in Chrome, Edge, or Safari to enable alerts.
              </p>
            )}

            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3">
                <div>
                  <div className="text-xs font-semibold text-white">Enable Browser Alerts</div>
                  <div className="text-[11px] text-zinc-400">
                    {subscribed ? 'Active on this device' : 'Zero-login · unsubscribe anytime'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || isIosNeedsInstall || !supported}
                  onClick={togglePush}
                  aria-pressed={subscribed}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                    subscribed
                      ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                      : 'bg-[#FED100] text-zinc-950 hover:bg-amber-300'
                  }`}
                >
                  {busy ? 'Saving…' : subscribed ? 'On' : 'Turn On'}
                </button>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Alert Scope
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleFilterChange(false, parishFilter)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                      !govOnly
                        ? 'border-[#009B3A] bg-[#009B3A]/20 text-white'
                        : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    All Breaking News
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleFilterChange(true, parishFilter)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                      govOnly
                        ? 'border-[#009B3A] bg-[#009B3A]/20 text-white'
                        : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    Official Gov Only
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="push-parish-filter"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                >
                  Parish Filter (Optional)
                </label>
                <select
                  id="push-parish-filter"
                  disabled={busy}
                  value={parishFilter}
                  onChange={(e) => handleFilterChange(govOnly, e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#009B3A]"
                >
                  <option value="">All Jamaica (Islandwide)</option>
                  {ALL_PARISHES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {statusMsg && (
                <p className="text-center text-xs font-medium text-[#FED100]">{statusMsg}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
