'use client';

import { useEffect, useState } from 'react';
import { getPublicSupabase } from '@/lib/supabase';

interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
}

export function FeedbackModal({ open, onClose }: FeedbackModalProps) {
  const [type, setType] = useState<'dead_link' | 'suggest_source'>('suggest_source');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;

    const supabase = getPublicSupabase();
    if (!supabase) {
      setFeedbackMsg('Supabase client is not configured.');
      return;
    }

    setSubmitting(true);
    setFeedbackMsg(null);
    const { error } = await supabase.from('user_feedback').insert({
      type,
      url: trimmedUrl,
      notes: notes.trim() || null,
    });
    setSubmitting(false);

    if (error) {
      setFeedbackMsg('Could not submit right now. Please try again.');
      return;
    }

    setUrl('');
    setNotes('');
    setFeedbackMsg('Thank you! Your submission was received.');
    setTimeout(() => {
      setFeedbackMsg(null);
      onClose();
    }, 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Report a broken link or suggest a source"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0b0c10] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Report Link / Suggest Source</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setType('suggest_source')}
              className={
                type === 'suggest_source'
                  ? 'flex-1 rounded-xl bg-[#009B3A]/25 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-[#009B3A]'
                  : 'flex-1 rounded-xl bg-white/[0.05] py-2 text-xs font-medium text-zinc-400 ring-1 ring-white/10'
              }
            >
              Suggest a Source
            </button>
            <button
              type="button"
              onClick={() => setType('dead_link')}
              className={
                type === 'dead_link'
                  ? 'flex-1 rounded-xl bg-amber-500/20 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-400'
                  : 'flex-1 rounded-xl bg-white/[0.05] py-2 text-xs font-medium text-zinc-400 ring-1 ring-white/10'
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
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#FED100] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/60"
            />
          </div>

          <div>
            <label htmlFor="fb-notes" className="block text-xs font-medium text-zinc-300">
              Notes (optional)
            </label>
            <textarea
              id="fb-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any helpful context..."
              className="mt-1 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#FED100] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/60"
            />
          </div>

          {feedbackMsg && <p className="text-xs font-medium text-[#FED100]">{feedbackMsg}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-5 py-2 text-xs font-bold text-[#060708] disabled:opacity-50"
            >
              {submitting ? 'Sending...' : 'Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
