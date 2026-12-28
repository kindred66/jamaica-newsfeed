'use client';

import { useEffect, useRef, useState } from 'react';

interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
}

export function FeedbackModal({ open, onClose }: FeedbackModalProps) {
  const [type, setType] = useState<'dead_link' | 'suggest_source'>('suggest_source');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
        'button:not([disabled]), input:not([tabindex="-1"]), textarea',
      );
      firstFocusable?.focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([tabindex="-1"]), textarea, a[href]',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;

    setSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'user_feedback',
          type,
          url: trimmedUrl,
          notes: notes.trim() || null,
          hp,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setSubmitting(false);

      if (!res.ok) {
        setFeedbackMsg(data.error || 'Could not submit right now. Please try again.');
        return;
      }

      setUrl('');
      setNotes('');
      setHp('');
      setFeedbackMsg('Thank you! Your submission was received.');
      window.setTimeout(() => {
        setFeedbackMsg(null);
        onClose();
      }, 1400);
    } catch {
      setSubmitting(false);
      setFeedbackMsg('Network error. Please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0b0c10] p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="feedback-modal-title" className="text-base font-bold text-white">
            Report Link / Suggest Source
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Honeypot field */}
          <input
            type="text"
            name="website"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="sr-only"
          />

          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={type === 'suggest_source'}
              onClick={() => setType('suggest_source')}
              className={
                type === 'suggest_source'
                  ? 'flex-1 rounded-xl bg-[#009B3A]/25 py-2.5 text-xs font-semibold text-emerald-200 ring-1 ring-[#009B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]'
                  : 'flex-1 rounded-xl bg-white/[0.05] py-2.5 text-xs font-medium text-zinc-400 ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]'
              }
            >
              Suggest a Source
            </button>
            <button
              type="button"
              aria-pressed={type === 'dead_link'}
              onClick={() => setType('dead_link')}
              className={
                type === 'dead_link'
                  ? 'flex-1 rounded-xl bg-amber-500/20 py-2.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]'
                  : 'flex-1 rounded-xl bg-white/[0.05] py-2.5 text-xs font-medium text-zinc-400 ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]'
              }
            >
              Report Broken Link
            </button>
          </div>

          <div>
            <label htmlFor="fb-url" className="block text-xs font-medium text-zinc-300">
              {type === 'suggest_source' ? 'Outlet or RSS Feed URL' : 'Broken Article URL'}
            </label>
            <input
              id="fb-url"
              type="url"
              required
              maxLength={500}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-zinc-400 focus:border-[#FED100] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/60"
            />
          </div>

          <div>
            <label htmlFor="fb-notes" className="block text-xs font-medium text-zinc-300">
              Notes (optional)
            </label>
            <textarea
              id="fb-notes"
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any helpful context..."
              className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-zinc-400 focus:border-[#FED100] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/60"
            />
          </div>

          {feedbackMsg && (
            <p role="status" aria-live="polite" className="text-xs font-medium text-[#FED100]">
              {feedbackMsg}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-5 py-2 text-xs font-bold text-[#060708] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
            >
              {submitting ? 'Sending...' : 'Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
