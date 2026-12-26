'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BROWSER_OPTIONS,
  DEVICE_OPTIONS,
  FEATURES_TRIED_OPTIONS,
  LOAD_SPEED_OPTIONS,
  NEUTRAL_GROUPING_OPTIONS,
  WOULD_INSTALL_OPTIONS,
  type BetaFeedbackRow,
} from '@/lib/feedback';

type TabKey = 'summary' | 'individual';

function formatJamaicaTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-JM', {
      timeZone: 'America/Jamaica',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function downloadCsv(rows: BetaFeedbackRow[]) {
  const headers = [
    'Submitted (America/Jamaica)',
    'Device',
    'Browser',
    'Ease of Use (1-5)',
    'Load Speed',
    'Features Tried',
    'Broken or Weird',
    'Suggested Sources',
    'Neutral & Grouping Fair/Clear',
    'Would Install App/APK',
    'Other Feedback',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        formatJamaicaTime(r.created_at),
        r.device,
        r.browser,
        r.ease_of_use,
        r.load_speed,
        (r.features_tried ?? []).join('; '),
        r.broken_or_weird ?? '',
        r.suggested_sources ?? '',
        r.neutral_grouping_fair,
        r.would_install,
        r.other_feedback ?? '',
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `jamaica-newsfeed-beta-feedback-${dateStamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function BreakdownCard({
  title,
  options,
  counts,
  total,
}: {
  title: string;
  options: readonly string[];
  counts: Record<string, number>;
  total: number;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#111319]/90 p-5 shadow-lg shadow-black/30">
      <h3 className="mb-4 text-sm font-semibold text-zinc-100">{title}</h3>
      <div className="space-y-3">
        {options.map((opt) => {
          const count = counts[opt] ?? 0;
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <div key={opt}>
              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                <span className="text-zinc-300">{opt}</span>
                <span className="shrink-0 font-mono text-zinc-400">
                  {count} <span className="text-zinc-500">({pct}%)</span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function WrittenResponsesCard({
  title,
  items,
}: {
  title: string;
  items: Array<{ id: string; text: string; created_at: string; meta: string }>;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#111319]/90 p-5 shadow-lg shadow-black/30">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
        <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-zinc-400">
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-zinc-500">No written responses yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-white/10 bg-black/30 p-3.5 text-sm text-zinc-200"
            >
              <p className="whitespace-pre-wrap leading-relaxed">{item.text}</p>
              <p className="mt-2 text-[11px] text-zinc-500">
                {item.meta} • {formatJamaicaTime(item.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function FeedbackResultsDashboard() {
  const [status, setStatus] = useState<'checking' | 'locked' | 'unlocked'>('checking');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [responses, setResponses] = useState<BetaFeedbackRow[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>('summary');

  useEffect(() => {
    let cancelled = false;
    async function checkSession() {
      try {
        const res = await fetch('/api/feedback/results', { cache: 'no-store' });
        if (cancelled) return;
        if (res.ok) {
          const json = (await res.json()) as { responses?: BetaFeedbackRow[] };
          setResponses(json.responses ?? []);
          setStatus('unlocked');
          return;
        }
        if (res.status === 503) {
          const json = (await res.json().catch(() => ({}))) as { error?: string };
          setAuthError(json.error || 'Server configuration missing.');
        }
        setStatus('locked');
      } catch {
        if (!cancelled) setStatus('locked');
      }
    }
    void checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await fetch('/api/feedback/results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        responses?: BetaFeedbackRow[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setAuthError(json.error || 'Incorrect password.');
        return;
      }
      setResponses(json.responses ?? []);
      setPassword('');
      setStatus('unlocked');
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    setLoading(true);
    try {
      const res = await fetch('/api/feedback/results', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as { responses?: BetaFeedbackRow[] };
        setResponses(json.responses ?? []);
      } else if (res.status === 401) {
        setStatus('locked');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLock() {
    await fetch('/api/feedback/results', { method: 'DELETE' }).catch(() => {});
    setResponses([]);
    setStatus('locked');
  }

  const stats = useMemo(() => {
    const total = responses.length;
    const countSingle = (getter: (r: BetaFeedbackRow) => string) => {
      const map: Record<string, number> = {};
      for (const r of responses) {
        const val = getter(r);
        if (val) map[val] = (map[val] ?? 0) + 1;
      }
      return map;
    };

    const featureCounts: Record<string, number> = {};
    for (const r of responses) {
      for (const f of r.features_tried ?? []) {
        featureCounts[f] = (featureCounts[f] ?? 0) + 1;
      }
    }

    const easeCounts: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
    let easeSum = 0;
    for (const r of responses) {
      easeSum += r.ease_of_use;
      const k = String(r.ease_of_use);
      easeCounts[k] = (easeCounts[k] ?? 0) + 1;
    }
    const easeAvg = total > 0 ? (easeSum / total).toFixed(2) : '—';

    const brokenNotes = responses
      .filter((r) => r.broken_or_weird?.trim())
      .map((r) => ({
        id: r.id,
        text: r.broken_or_weird!.trim(),
        created_at: r.created_at,
        meta: `${r.device} • ${r.browser}`,
      }));

    const sourceNotes = responses
      .filter((r) => r.suggested_sources?.trim())
      .map((r) => ({
        id: r.id,
        text: r.suggested_sources!.trim(),
        created_at: r.created_at,
        meta: `${r.device} • ${r.browser}`,
      }));

    const otherNotes = responses
      .filter((r) => r.other_feedback?.trim())
      .map((r) => ({
        id: r.id,
        text: r.other_feedback!.trim(),
        created_at: r.created_at,
        meta: `${r.device} • ${r.browser}`,
      }));

    return {
      total,
      deviceCounts: countSingle((r) => r.device),
      browserCounts: countSingle((r) => r.browser),
      speedCounts: countSingle((r) => r.load_speed),
      featureCounts,
      neutralCounts: countSingle((r) => r.neutral_grouping_fair),
      installCounts: countSingle((r) => r.would_install),
      easeCounts,
      easeAvg,
      brokenNotes,
      sourceNotes,
      otherNotes,
    };
  }, [responses]);

  if (status === 'checking') {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-[#111319]/90 p-8 text-center text-sm text-zinc-400">
        Checking session...
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#111319]/95 shadow-2xl shadow-black/50">
        <div className="h-2 w-full bg-gradient-to-r from-[#009B3A] via-[#FED100] to-[#009B3A]" />
        <form onSubmit={handleUnlock} className="p-6 sm:p-7">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#009B3A]/15 px-3 py-1 text-xs font-semibold text-[#FED100] ring-1 ring-[#009B3A]/40">
            🔒 Private Responses
          </span>
          <h1 className="mt-3 text-xl font-bold text-white">Beta Feedback Dashboard</h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Enter your admin password to view beta feedback summaries and export CSV.
          </p>

          <div className="mt-5">
            <label htmlFor="admin-password" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Admin Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter FEEDBACK_ADMIN_PASSWORD"
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#009B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B3A]/60"
            />
          </div>

          {authError && (
            <p role="alert" className="mt-3 text-xs font-medium text-red-400">
              {authError}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#009B3A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#00b343] disabled:opacity-60"
            >
              {loading ? 'Unlocking...' : 'Unlock Responses'}
            </button>
            <Link href="/feedback" className="text-xs text-zinc-400 hover:text-zinc-200">
              ← Back to Form
            </Link>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#111319]/95 shadow-xl shadow-black/40">
        <div className="h-2 w-full bg-gradient-to-r from-[#009B3A] via-[#FED100] to-[#009B3A]" />
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Beta Feedback Responses
              </h1>
              <span className="rounded-full bg-[#009B3A]/20 px-3 py-0.5 text-xs font-semibold text-[#FED100] ring-1 ring-[#009B3A]/40">
                {stats.total} {stats.total === 1 ? 'response' : 'responses'}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Timestamps shown in Jamaica time (America/Jamaica)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadCsv(responses)}
              disabled={responses.length === 0}
              className="rounded-xl bg-[#FED100] px-3.5 py-2 text-xs font-bold text-black transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <Link
              href="/feedback"
              className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            >
              View Form
            </Link>
            <button
              type="button"
              onClick={handleLock}
              className="rounded-xl border border-white/10 px-3 py-2 text-xs text-zinc-400 transition hover:border-red-500/40 hover:text-red-300"
            >
              Lock
            </button>
          </div>
        </div>

        {/* Google Forms-style Tabs */}
        <div className="flex border-t border-white/10 px-5 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`border-b-2 px-4 py-3 text-sm font-semibold transition ${
              activeTab === 'summary'
                ? 'border-[#FED100] text-[#FED100]'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('individual')}
            className={`border-b-2 px-4 py-3 text-sm font-semibold transition ${
              activeTab === 'individual'
                ? 'border-[#FED100] text-[#FED100]'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Individual Responses ({stats.total})
          </button>
        </div>
      </div>

      {stats.total === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#111319]/90 p-10 text-center">
          <p className="text-base font-medium text-zinc-200">No responses recorded yet</p>
          <p className="mt-1 text-sm text-zinc-400">
            Share <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">/feedback</code> with
            beta testers and their answers will appear here automatically.
          </p>
        </div>
      ) : activeTab === 'summary' ? (
        <div className="space-y-4">
          {/* Ease of Use 1-5 Scale Card */}
          <section className="rounded-2xl border border-white/10 bg-[#111319]/90 p-5 shadow-lg shadow-black/30">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-100">
                3. Overall ease of use (1–5 scale)
              </h3>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-[#FED100]">{stats.easeAvg}</span>
                <span className="text-xs text-zinc-400">/ 5 average</span>
              </div>
            </div>
            <div className="space-y-2.5">
              {(['5', '4', '3', '2', '1'] as const).map((score) => {
                const count = stats.easeCounts[score] ?? 0;
                const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={score} className="flex items-center gap-3 text-xs">
                    <span className="w-12 shrink-0 font-mono text-zinc-300">{score} / 5</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-16 shrink-0 text-right font-mono text-zinc-400">
                      {count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <BreakdownCard
              title="1. Device tested on"
              options={DEVICE_OPTIONS}
              counts={stats.deviceCounts}
              total={stats.total}
            />
            <BreakdownCard
              title="2. Browser used"
              options={BROWSER_OPTIONS}
              counts={stats.browserCounts}
              total={stats.total}
            />
            <BreakdownCard
              title="4. Load speed on connection"
              options={LOAD_SPEED_OPTIONS}
              counts={stats.speedCounts}
              total={stats.total}
            />
            <BreakdownCard
              title="8. Neutral headlines & multi-source grouping"
              options={NEUTRAL_GROUPING_OPTIONS}
              counts={stats.neutralCounts}
              total={stats.total}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <BreakdownCard
              title="5. Features tried (% of respondents)"
              options={FEATURES_TRIED_OPTIONS}
              counts={stats.featureCounts}
              total={stats.total}
            />
            <BreakdownCard
              title="9. Would install as an app / APK"
              options={WOULD_INSTALL_OPTIONS}
              counts={stats.installCounts}
              total={stats.total}
            />
          </div>

          <WrittenResponsesCard
            title="6. Did anything break, look weird, or fail to load?"
            items={stats.brokenNotes}
          />
          <WrittenResponsesCard
            title="7. Suggested FREE Jamaican news sites, parish pages, or sources"
            items={stats.sourceNotes}
          />
          <WrittenResponsesCard
            title="10. Other feature requests or honest feedback"
            items={stats.otherNotes}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {responses.map((row, idx) => (
            <article
              key={row.id}
              className="rounded-2xl border border-white/10 bg-[#111319]/90 p-5 shadow-lg shadow-black/30"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#009B3A]/20 px-2.5 py-0.5 text-xs font-semibold text-[#FED100]">
                    #{responses.length - idx}
                  </span>
                  <span className="text-xs font-medium text-zinc-200">
                    {row.device} • {row.browser}
                  </span>
                </div>
                <time className="text-xs text-zinc-400">
                  {formatJamaicaTime(row.created_at)}
                </time>
              </div>

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-zinc-500">Ease of use</dt>
                  <dd className="font-semibold text-[#FED100]">{row.ease_of_use} / 5</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Load speed</dt>
                  <dd className="text-zinc-200">{row.load_speed}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Neutral & multi-source grouping</dt>
                  <dd className="text-zinc-200">{row.neutral_grouping_fair}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Would install as app / APK</dt>
                  <dd className="text-zinc-200">{row.would_install}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-zinc-500">Features tried</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {(row.features_tried ?? []).length > 0 ? (
                      row.features_tried.map((f) => (
                        <span
                          key={f}
                          className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-zinc-300"
                        >
                          {f}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-zinc-500">None selected</span>
                    )}
                  </dd>
                </div>

                {row.broken_or_weird && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-zinc-500">Broken / weird / failed to load</dt>
                    <dd className="mt-1 whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-xs text-zinc-200">
                      {row.broken_or_weird}
                    </dd>
                  </div>
                )}
                {row.suggested_sources && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-zinc-500">Suggested sources</dt>
                    <dd className="mt-1 whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-xs text-zinc-200">
                      {row.suggested_sources}
                    </dd>
                  </div>
                )}
                {row.other_feedback && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-zinc-500">Other feedback</dt>
                    <dd className="mt-1 whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-xs text-zinc-200">
                      {row.other_feedback}
                    </dd>
                  </div>
                )}
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
