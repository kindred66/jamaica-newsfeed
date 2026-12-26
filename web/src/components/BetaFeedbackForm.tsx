'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BROWSER_OPTIONS,
  DEVICE_OPTIONS,
  FEATURES_TRIED_OPTIONS,
  LOAD_SPEED_OPTIONS,
  NEUTRAL_GROUPING_OPTIONS,
  WOULD_INSTALL_OPTIONS,
  formatFeedbackWhatsAppSummary,
  type BetaFeedbackPayload,
} from '@/lib/feedback';

type RequiredFieldKey =
  | 'device'
  | 'browser'
  | 'ease_of_use'
  | 'load_speed'
  | 'neutral_grouping_fair'
  | 'would_install';

const REQUIRED_FIELDS: RequiredFieldKey[] = [
  'device',
  'browser',
  'ease_of_use',
  'load_speed',
  'neutral_grouping_fair',
  'would_install',
];

function QuestionCard({
  id,
  number,
  title,
  required = false,
  error,
  children,
}: {
  id: string;
  number: number;
  title: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={`rounded-2xl border bg-[#111319]/90 p-5 sm:p-6 shadow-lg shadow-black/40 backdrop-blur-md transition-colors ${
        error
          ? 'border-red-500/70 ring-1 ring-red-500/40'
          : 'border-white/10 focus-within:border-[#009B3A]/60'
      }`}
    >
      <div className="mb-4 flex items-start gap-2.5">
        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#009B3A]/20 text-xs font-semibold text-[#FED100] ring-1 ring-[#009B3A]/40">
          {number}
        </span>
        <div className="flex-1">
          <h2 className="text-base font-medium leading-snug text-zinc-100">
            {title}
            {required && (
              <span className="ml-1.5 text-red-400" aria-label="Required">
                *
              </span>
            )}
          </h2>
        </div>
      </div>

      {children}

      {error && (
        <p role="alert" className="mt-3 flex items-center gap-1.5 text-xs font-medium text-red-400">
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      )}
    </section>
  );
}

function RadioList({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: readonly string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label={name}>
      {options.map((option) => {
        const selected = value === option;
        return (
          <label
            key={option}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
              selected
                ? 'border-[#009B3A] bg-[#009B3A]/15 text-white'
                : 'border-white/10 bg-white/[0.02] text-zinc-300 hover:border-white/20 hover:bg-white/[0.04]'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={selected}
              onChange={() => onChange(option)}
              className="h-4 w-4 accent-[#009B3A]"
            />
            <span>{option}</span>
          </label>
        );
      })}
    </div>
  );
}

export default function BetaFeedbackForm() {
  const [device, setDevice] = useState('');
  const [browser, setBrowser] = useState('');
  const [easeOfUse, setEaseOfUse] = useState<number>(0);
  const [loadSpeed, setLoadSpeed] = useState('');
  const [featuresTried, setFeaturesTried] = useState<string[]>([]);
  const [brokenOrWeird, setBrokenOrWeird] = useState('');
  const [suggestedSources, setSuggestedSources] = useState('');
  const [neutralGroupingFair, setNeutralGroupingFair] = useState('');
  const [wouldInstall, setWouldInstall] = useState('');
  const [otherFeedback, setOtherFeedback] = useState('');

  const [errors, setErrors] = useState<Partial<Record<RequiredFieldKey, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedPayload, setSubmittedPayload] = useState<BetaFeedbackPayload | null>(null);
  const [copied, setCopied] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const completedRequiredCount = useMemo(() => {
    let count = 0;
    if (device) count += 1;
    if (browser) count += 1;
    if (easeOfUse >= 1 && easeOfUse <= 5) count += 1;
    if (loadSpeed) count += 1;
    if (neutralGroupingFair) count += 1;
    if (wouldInstall) count += 1;
    return count;
  }, [device, browser, easeOfUse, loadSpeed, neutralGroupingFair, wouldInstall]);

  const progressPct = Math.round((completedRequiredCount / REQUIRED_FIELDS.length) * 100);

  function clearError(key: RequiredFieldKey) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function toggleFeature(feature: string) {
    setFeaturesTried((prev) =>
      prev.includes(feature) ? prev.filter((f) => f !== feature) : [...prev, feature],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError('');

    const nextErrors: Partial<Record<RequiredFieldKey, string>> = {};
    if (!device) nextErrors.device = 'Please choose the device you tested on.';
    if (!browser) nextErrors.browser = 'Please choose the browser you used.';
    if (easeOfUse < 1 || easeOfUse > 5) {
      nextErrors.ease_of_use = 'Please select a rating from 1 to 5.';
    }
    if (!loadSpeed) nextErrors.load_speed = 'Please select how fast the site loaded.';
    if (!neutralGroupingFair) {
      nextErrors.neutral_grouping_fair = 'Please let us know how the neutral headlines felt.';
    }
    if (!wouldInstall) {
      nextErrors.would_install = 'Please let us know if you would install it as an app / APK.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstKey = REQUIRED_FIELDS.find((k) => nextErrors[k]);
      if (firstKey) {
        document.getElementById(`q-${firstKey}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
      return;
    }

    const payload: BetaFeedbackPayload = {
      device,
      browser,
      ease_of_use: easeOfUse,
      load_speed: loadSpeed,
      features_tried: featuresTried,
      broken_or_weird: brokenOrWeird.trim() || null,
      suggested_sources: suggestedSources.trim() || null,
      neutral_grouping_fair: neutralGroupingFair,
      would_install: wouldInstall,
      other_feedback: otherFeedback.trim() || null,
    };

    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setSubmitError(json.error || 'Could not submit your feedback. Please try again.');
        return;
      }
      setSubmittedPayload(payload);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError('Network error while submitting feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyWhatsApp() {
    if (!submittedPayload) return;
    const text = formatFeedbackWhatsAppSummary(submittedPayload);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  function handleReset() {
    setDevice('');
    setBrowser('');
    setEaseOfUse(0);
    setLoadSpeed('');
    setFeaturesTried([]);
    setBrokenOrWeird('');
    setSuggestedSources('');
    setNeutralGroupingFair('');
    setWouldInstall('');
    setOtherFeedback('');
    setErrors({});
    setSubmitError('');
    setSubmittedPayload(null);
    setCopied(false);
  }

  if (submittedPayload) {
    return (
      <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#111319]/95 shadow-2xl shadow-black/50">
        <div className="h-2 w-full bg-gradient-to-r from-[#009B3A] via-[#FED100] to-[#009B3A]" />
        <div className="p-6 sm:p-8">
          <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#009B3A]/20 text-2xl text-[#FED100] ring-1 ring-[#009B3A]/50">
            ✓
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Your response has been recorded
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Big up! Thank you for testing <span className="text-zinc-200">My Jamaica News Feed</span>.
            Your feedback goes straight to the team to make the app faster and sharper.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              aria-live="polite"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#009B3A] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#009B3A]/25 transition-colors hover:bg-[#00b343]"
            >
              {copied ? '✓ Copied for WhatsApp!' : 'Copy Summary for WhatsApp'}
            </button>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-zinc-100 transition hover:bg-white/10"
            >
              Back to News Feed
            </Link>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="mt-6 text-xs text-zinc-400 underline-offset-4 hover:text-[#FED100] hover:underline"
          >
            Submit another response
          </button>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      {/* Header Card */}
      <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#111319]/95 shadow-xl shadow-black/40">
        <div className="h-2 w-full bg-gradient-to-r from-[#009B3A] via-[#FED100] to-[#009B3A]" />
        <div className="p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#009B3A]/15 px-3 py-1 text-xs font-semibold text-[#FED100] ring-1 ring-[#009B3A]/40">
              🇯🇲 Beta Tester Survey
            </span>
            <Link
              href="/"
              className="text-xs font-medium text-zinc-400 transition hover:text-white"
            >
              ← Back to News Feed
            </Link>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            My Jamaica News Feed — Beta Feedback
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Takes ~60 seconds. Tell us how the feed felt on your phone or computer so we can fix
            bugs and add the Jamaican sources you want most.
          </p>

          {/* Progress Indicator */}
          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-zinc-400">
                Required questions: <strong className="text-zinc-200">{completedRequiredCount}</strong> of{' '}
                {REQUIRED_FIELDS.length}
              </span>
              <span className="font-mono text-[#FED100]">{progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#009B3A] to-[#FED100] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-red-400">* Indicates required question</p>
          </div>
        </div>
      </div>

      {/* Q1 */}
      <QuestionCard
        id="q-device"
        number={1}
        title="Device tested on"
        required
        error={errors.device}
      >
        <RadioList
          name="device"
          options={DEVICE_OPTIONS}
          value={device}
          onChange={(val) => {
            setDevice(val);
            clearError('device');
          }}
        />
      </QuestionCard>

      {/* Q2 */}
      <QuestionCard
        id="q-browser"
        number={2}
        title="Browser used"
        required
        error={errors.browser}
      >
        <RadioList
          name="browser"
          options={BROWSER_OPTIONS}
          value={browser}
          onChange={(val) => {
            setBrowser(val);
            clearError('browser');
          }}
        />
      </QuestionCard>

      {/* Q3 */}
      <QuestionCard
        id="q-ease_of_use"
        number={3}
        title="Overall ease of use"
        required
        error={errors.ease_of_use}
      >
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((score) => {
              const selected = easeOfUse === score;
              return (
                <button
                  key={score}
                  type="button"
                  onClick={() => {
                    setEaseOfUse(score);
                    clearError('ease_of_use');
                  }}
                  aria-pressed={selected}
                  className={`flex h-12 flex-col items-center justify-center rounded-xl border text-base font-bold transition ${
                    selected
                      ? 'border-[#FED100] bg-[#009B3A]/25 text-[#FED100] ring-1 ring-[#FED100]/50'
                      : 'border-white/10 bg-white/[0.02] text-zinc-300 hover:border-white/25 hover:bg-white/[0.05]'
                  }`}
                >
                  {score}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between px-1 text-xs text-zinc-400">
            <span>1 = Very confusing</span>
            <span>5 = Super easy</span>
          </div>
        </div>
      </QuestionCard>

      {/* Q4 */}
      <QuestionCard
        id="q-load_speed"
        number={4}
        title="Load speed on your connection"
        required
        error={errors.load_speed}
      >
        <RadioList
          name="load_speed"
          options={LOAD_SPEED_OPTIONS}
          value={loadSpeed}
          onChange={(val) => {
            setLoadSpeed(val);
            clearError('load_speed');
          }}
        />
      </QuestionCard>

      {/* Q5 */}
      <QuestionCard id="q-features_tried" number={5} title="Features tried">
        <div className="grid gap-2 sm:grid-cols-2">
          {FEATURES_TRIED_OPTIONS.map((feature) => {
            const checked = featuresTried.includes(feature);
            return (
              <label
                key={feature}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                  checked
                    ? 'border-[#009B3A] bg-[#009B3A]/15 text-white'
                    : 'border-white/10 bg-white/[0.02] text-zinc-300 hover:border-white/20 hover:bg-white/[0.04]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleFeature(feature)}
                  className="h-4 w-4 rounded accent-[#009B3A]"
                />
                <span>{feature}</span>
              </label>
            );
          })}
        </div>
      </QuestionCard>

      {/* Q6 */}
      <QuestionCard
        id="q-broken_or_weird"
        number={6}
        title="Did anything break, look weird, or fail to load?"
      >
        <textarea
          rows={3}
          value={brokenOrWeird}
          onChange={(e) => setBrokenOrWeird(e.target.value)}
          placeholder="Optional — describe any glitches, slow images, or layout issues…"
          className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#009B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B3A]/60"
        />
      </QuestionCard>

      {/* Q7 */}
      <QuestionCard
        id="q-suggested_sources"
        number={7}
        title="Other FREE Jamaican news sites, parish pages, or sources to add?"
      >
        <textarea
          rows={3}
          value={suggestedSources}
          onChange={(e) => setSuggestedSources(e.target.value)}
          placeholder="Optional — e.g. parish bulletins, community blogs, radio news feeds…"
          className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#009B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B3A]/60"
        />
      </QuestionCard>

      {/* Q8 */}
      <QuestionCard
        id="q-neutral_grouping_fair"
        number={8}
        title="Did the neutral headlines and multi-source grouping feel fair and clear?"
        required
        error={errors.neutral_grouping_fair}
      >
        <RadioList
          name="neutral_grouping_fair"
          options={NEUTRAL_GROUPING_OPTIONS}
          value={neutralGroupingFair}
          onChange={(val) => {
            setNeutralGroupingFair(val);
            clearError('neutral_grouping_fair');
          }}
        />
      </QuestionCard>

      {/* Q9 */}
      <QuestionCard
        id="q-would_install"
        number={9}
        title="Would you install this as an app / APK on your phone?"
        required
        error={errors.would_install}
      >
        <RadioList
          name="would_install"
          options={WOULD_INSTALL_OPTIONS}
          value={wouldInstall}
          onChange={(val) => {
            setWouldInstall(val);
            clearError('would_install');
          }}
        />
      </QuestionCard>

      {/* Q10 */}
      <QuestionCard
        id="q-other_feedback"
        number={10}
        title="Any other feature requests or honest feedback?"
      >
        <textarea
          rows={3}
          value={otherFeedback}
          onChange={(e) => setOtherFeedback(e.target.value)}
          placeholder="Optional — tell us what would make this your daily go-to…"
          className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#009B3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B3A]/60"
        />
      </QuestionCard>

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/50 bg-red-950/40 px-4 py-3 text-sm text-red-200"
        >
          {submitError}
        </div>
      )}

      {/* Submit Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#009B3A] to-[#00b343] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#009B3A]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Submitting…' : 'Submit Feedback'}
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="text-xs text-zinc-400 transition hover:text-zinc-200"
        >
          Clear form
        </button>
      </div>
    </form>
  );
}
