'use client';

import { useEffect } from 'react';
import { FEED_CATEGORIES } from '@/lib/types';
import {
  ALL_PARISHES,
  DEFAULT_PREFERENCES,
  KNOWN_SOURCES,
  type UserPreferences,
} from '@/lib/preferences';

interface PreferencesDrawerProps {
  open: boolean;
  onClose: () => void;
  prefs: UserPreferences;
  onChange: (next: UserPreferences) => void;
}

export function PreferencesDrawer({ open, onClose, prefs, onChange }: PreferencesDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleCategory = (cat: string) => {
    const exists = prefs.mutedCategories.includes(cat);
    onChange({
      ...prefs,
      mutedCategories: exists
        ? prefs.mutedCategories.filter((c) => c !== cat)
        : [...prefs.mutedCategories, cat],
    });
  };

  const toggleSource = (slug: string) => {
    const exists = prefs.mutedSources.includes(slug);
    onChange({
      ...prefs,
      mutedSources: exists
        ? prefs.mutedSources.filter((s) => s !== slug)
        : [...prefs.mutedSources, slug],
    });
  };

  const toggleableCategories = FEED_CATEGORIES.filter((c) => c !== 'All');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="My Parish and Feed Preferences"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-[#0b0c10] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div>
            <h2 className="text-base font-bold text-white">My Parish &amp; Preferences</h2>
            <p className="text-[11px] text-zinc-400">Saved locally on your device · Zero login</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-6 overflow-y-auto overscroll-contain pr-1">
          {/* Home Parish */}
          <div>
            <label htmlFor="home-parish" className="block text-xs font-semibold uppercase tracking-wider text-[#FED100]">
              Pin Home Parish
            </label>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Adds a quick &ldquo;My Parish&rdquo; filter pill to your feed.
            </p>
            <select
              id="home-parish"
              value={prefs.homeParish ?? ''}
              onChange={(e) => onChange({ ...prefs, homeParish: e.target.value || null })}
              className="mt-2 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white focus:border-[#FED100] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]/60"
            >
              <option value="" className="bg-[#0b0c10]">
                None selected
              </option>
              {ALL_PARISHES.map((p) => (
                <option key={p} value={p} className="bg-[#0b0c10]">
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Mute Categories */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Visible Categories
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">Uncheck any category you want hidden.</p>
            <div className="mt-2.5 space-y-2">
              {toggleableCategories.map((cat) => {
                const enabled = !prefs.mutedCategories.includes(cat);
                return (
                  <label
                    key={cat}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
                  >
                    <span>{cat}</span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => toggleCategory(cat)}
                      className="h-4 w-4 accent-[#009B3A]"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Mute Outlets */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              News Outlets
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-400">Uncheck any outlet to mute it from your feed.</p>
            <div className="mt-2.5 space-y-2">
              {KNOWN_SOURCES.map((src) => {
                const enabled = !prefs.mutedSources.includes(src.slug);
                return (
                  <label
                    key={src.slug}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
                  >
                    <span>{src.name}</span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => toggleSource(src.slug)}
                      className="h-4 w-4 accent-[#009B3A]"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_PREFERENCES)}
            className="text-xs font-medium text-zinc-400 hover:text-white"
          >
            Reset defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] px-5 py-2 text-xs font-bold text-[#060708]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
