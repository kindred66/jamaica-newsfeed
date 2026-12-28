'use client';

import { useEffect, useState } from 'react';
import type { UtilityPayload } from '@/app/api/utility/route';

type CurrencyCode = 'USD' | 'CAD' | 'GBP';

const CURRENCY_ORDER: CurrencyCode[] = ['USD', 'CAD', 'GBP'];
const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  USD: '$1',
  CAD: 'CA$1',
  GBP: '£1',
};

function formatJamaicaClock(now: Date): { time: string; date: string } {
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Jamaica',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);
  const date = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Jamaica',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(now);
  return { time, date };
}

function WeatherIcon({ code, isDay }: { code: number; isDay: boolean }) {
  // WMO weather codes: 0 clear, 1-3 partly cloudy, 45-48 fog, 51+ rain/storm
  if (code >= 51) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-sky-400" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 14.9A7 7 0 1115.71 8h1.79a4.5 4.5 0 012.5 8.24M8 19v2m4-3v2m4-1v2" />
      </svg>
    );
  }
  if (code >= 1 && code <= 48) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-amber-300" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    );
  }
  if (!isDay) {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-indigo-300" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#FED100]" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

export function UtilityStrip({ variant = 'card' }: { variant?: 'mobile' | 'sidebar' | 'card' }) {
  const [now, setNow] = useState<Date | null>(null);
  const [data, setData] = useState<UtilityPayload | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [hubIdx, setHubIdx] = useState(0);

  useEffect(() => {
    const initTimer = window.setTimeout(() => setNow(new Date()), 0);
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/utility')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: UtilityPayload | null) => {
        if (active && json) setData(json);
      })
      .catch(() => {
        // Keep graceful defaults if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const clock = now ? formatJamaicaClock(now) : { time: '--:--:--', date: 'Jamaica' };
  const weatherList = data?.weather?.length
    ? data.weather
    : [{ name: 'Montego Bay', tempC: 27, weatherCode: 2, isDay: true }];
  const currentWeather = weatherList[hubIdx % weatherList.length];

  const fxRate =
    data?.fx == null
      ? null
      : currency === 'USD'
        ? data.fx.usdToJmd
        : currency === 'CAD'
          ? data.fx.cadToJmd
          : data.fx.gbpToJmd;

  const cycleCurrency = () => {
    setCurrency((prev) => {
      const nextIdx = (CURRENCY_ORDER.indexOf(prev) + 1) % CURRENCY_ORDER.length;
      return CURRENCY_ORDER[nextIdx];
    });
  };

  const cycleHub = () => {
    setHubIdx((prev) => (prev + 1) % weatherList.length);
  };

  if (variant === 'mobile') {
    return (
      <section
        aria-label="Jamaica time, exchange rate, and weather"
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 lg:hidden"
      >
        <div
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#141414] px-3 py-1.5 text-[11px] font-medium text-zinc-200 tabular-nums"
          suppressHydrationWarning
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#009B3A]" aria-hidden="true" />
          <span className="font-semibold text-white">{clock.time}</span>
          <span className="text-zinc-400">EST</span>
          <span className="text-zinc-500">·</span>
          <span className="text-zinc-400">{clock.date}</span>
        </div>

        <button
          type="button"
          onClick={cycleCurrency}
          title="Tap to switch USD / CAD / GBP"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#141414] px-3 py-1.5 text-[11px] font-medium text-zinc-200 tabular-nums transition-colors hover:border-[#FED100]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
        >
          <span className="font-bold text-[#FED100]">{currency}</span>
          <span className="text-zinc-400">{CURRENCY_SYMBOL[currency]} →</span>
          <span className="font-semibold text-white">
            {fxRate !== null ? `J$${fxRate.toFixed(2)}` : 'J$--.--'}
          </span>
        </button>

        <button
          type="button"
          onClick={cycleHub}
          title="Tap to switch Jamaican parish"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#141414] px-3 py-1.5 text-[11px] font-medium text-zinc-200 tabular-nums transition-colors hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
        >
          <WeatherIcon code={currentWeather.weatherCode} isDay={currentWeather.isDay} />
          <span className="text-zinc-300">{currentWeather.name}</span>
          <span className="text-zinc-600">·</span>
          <span className="font-semibold text-white">{currentWeather.tempC}°C</span>
        </button>
      </section>
    );
  }

  const weatherButton = (
    <button
      type="button"
      onClick={cycleHub}
      title="Click to switch parish weather"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 tabular-nums transition-colors hover:border-white/20 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
    >
      <WeatherIcon code={currentWeather.weatherCode} isDay={currentWeather.isDay} />
      <span className="truncate text-zinc-300">{currentWeather.name}</span>
      <span className="text-zinc-600">·</span>
      <span className="font-bold text-white">{currentWeather.tempC}°C</span>
    </button>
  );

  const fxRateRow = (
    <div className="flex min-w-0 items-center gap-1.5 text-xs tabular-nums">
      <span className="font-bold text-[#FED100]">{currency}</span>
      <span className="text-zinc-400">{CURRENCY_SYMBOL[currency]} →</span>
      <span className="font-bold text-white">
        {fxRate !== null ? `J$${fxRate.toFixed(2)}` : 'J$--.--'}
      </span>
      <a
        href={data?.fx?.sourceUrl ?? 'https://boj.org.jm/market/foreign-exchange/indicative-rates/'}
        target="_blank"
        rel="noopener noreferrer"
        className="ml-0.5 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400 transition-colors hover:text-[#FED100] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
        title="Bank of Jamaica indicative rates"
      >
        BOJ
      </a>
    </div>
  );

  const fxToggles = (
    <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.04] p-0.5 ring-1 ring-white/[0.06]">
      {CURRENCY_ORDER.map((code) => {
        const active = currency === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={active}
            onClick={() => setCurrency(code)}
            className={`min-h-[26px] min-w-[34px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100] ${
              active
                ? 'bg-[#FED100] text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );

  return (
    <section
      aria-label="Jamaica time, exchange rate, and weather"
      className="rounded-3xl border border-white/10 bg-[#141414] px-4 py-2.5"
    >
      {/* Mobile (< 768px): Compact 2-row card */}
      <div className="md:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 tabular-nums" suppressHydrationWarning>
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#009B3A]" aria-hidden="true" />
              <span>{clock.time}</span>
            </div>
            <p className="mt-0.5 truncate pl-3.5 text-[11px] text-zinc-400">
              EST · {clock.date}
            </p>
          </div>
          {weatherButton}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
          {fxRateRow}
          {fxToggles}
        </div>
      </div>

      {/* Desktop (>= 768px): Balanced 3-column strip */}
      <div className="hidden md:grid md:grid-cols-3 md:items-center">
        {/* Left: Live Jamaica Clock */}
        <div className="border-r border-white/10 pr-4 tabular-nums" suppressHydrationWarning>
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#009B3A]" aria-hidden="true" />
            <span>{clock.time}</span>
          </div>
          <p className="mt-0.5 pl-4 text-[11px] text-zinc-400">EST · {clock.date}</p>
        </div>

        {/* Center: Weather */}
        <div className="flex justify-center border-r border-white/10 px-4">
          {weatherButton}
        </div>

        {/* Right: BOJ FX Rate + Toggles */}
        <div className="flex flex-col items-end gap-1.5 pl-4">
          {fxRateRow}
          {fxToggles}
        </div>
      </div>
    </section>
  );
}
