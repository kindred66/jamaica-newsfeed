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
      setStatusMsg('Push keys not configured yet.');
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
      {statusMsg && (
        <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">{statusMsg}</span>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={togglePush}
        className={
          subscribed
            ? 'inline-flex items-center gap-1.5 rounded-full border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
            : 'inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-600 hover:text-emerald-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
        }
        title="Get alerts for breaking news and Government Programs"
      >
        <span aria-hidden="true">{subscribed ? '🔔' : '🔕'}</span>
        <span>{subscribed ? 'Alerts On' : 'Get Alerts'}</span>
      </button>
    </div>
  );
}
