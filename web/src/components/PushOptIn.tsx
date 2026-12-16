'use client';

import { useEffect, useState } from 'react';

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
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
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

  if (!supported) return null;

  const togglePush = async () => {
    if (!vapidPublicKey) {
      setStatusMsg('Push keys not configured');
      setTimeout(() => setStatusMsg(null), 3000);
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
        setStatusMsg('Alerts paused');
      } else {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          setStatusMsg('Permission denied');
          return;
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
        const res = await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: sub.toJSON(), topics: ['breaking', 'gov'] }),
        });
        if (!res.ok) throw new Error('Failed to save subscription');
        setSubscribed(true);
        setStatusMsg('Alerts enabled');
      }
    } catch {
      setStatusMsg('Could not update alerts');
    } finally {
      setBusy(false);
      setTimeout(() => setStatusMsg(null), 3000);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {statusMsg && <span className="hidden text-xs text-zinc-400 sm:inline">{statusMsg}</span>}
      <button
        type="button"
        disabled={busy}
        onClick={togglePush}
        className={
          subscribed
            ? 'inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/30'
            : 'inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-xs font-semibold text-zinc-200 ring-1 ring-white/10 transition hover:bg-white/[0.12] hover:text-white'
        }
        title="Get alerts for breaking news and Government Programs"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        <span>{subscribed ? 'Alerts On' : 'Alerts'}</span>
      </button>
    </div>
  );
}
