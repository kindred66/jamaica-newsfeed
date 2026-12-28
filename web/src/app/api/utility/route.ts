import { NextResponse } from 'next/server';

export const revalidate = 900; // 15 minutes

interface WeatherHub {
  name: string;
  lat: number;
  lon: number;
}

const WEATHER_HUBS: WeatherHub[] = [
  { name: 'Montego Bay', lat: 18.4762, lon: -77.8939 },
  { name: 'Kingston', lat: 17.997, lon: -76.7936 },
  { name: 'Ocho Rios', lat: 18.4074, lon: -77.1031 },
  { name: 'Mandeville', lat: 18.0417, lon: -77.5071 },
];

export interface UtilityWeatherItem {
  name: string;
  tempC: number;
  weatherCode: number;
  isDay: boolean;
}

export interface UtilityFxRates {
  usdToJmd: number;
  cadToJmd: number;
  gbpToJmd: number;
  updatedAt: string;
  sourceUrl: string;
}

export interface UtilityPayload {
  weather: UtilityWeatherItem[];
  fx: UtilityFxRates | null;
}

async function fetchWeather(): Promise<UtilityWeatherItem[]> {
  const lats = WEATHER_HUBS.map((h) => h.lat).join(',');
  const lons = WEATHER_HUBS.map((h) => h.lon).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,weather_code,is_day&timezone=America/Jamaica`;

  const res = await fetch(url, { next: { revalidate: 900 } });
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
  const data = (await res.json()) as Array<{
    current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
  }>;

  const list = Array.isArray(data) ? data : [data];
  return WEATHER_HUBS.map((hub, idx) => {
    const current = list[idx]?.current;
    return {
      name: hub.name,
      tempC: Math.round(current?.temperature_2m ?? 27),
      weatherCode: current?.weather_code ?? 2,
      isDay: (current?.is_day ?? 1) === 1,
    };
  });
}

async function fetchFx(): Promise<UtilityFxRates | null> {
  const res = await fetch('https://open.er-api.com/v6/latest/USD', {
    next: { revalidate: 1800 },
  });
  if (!res.ok) throw new Error(`FX API HTTP ${res.status}`);
  const data = (await res.json()) as {
    result?: string;
    time_last_update_utc?: string;
    rates?: Record<string, number>;
  };
  const jmd = data.rates?.JMD;
  const cad = data.rates?.CAD;
  const gbp = data.rates?.GBP;
  if (!jmd || !cad || !gbp) return null;

  return {
    usdToJmd: Number(jmd.toFixed(2)),
    cadToJmd: Number((jmd / cad).toFixed(2)),
    gbpToJmd: Number((jmd / gbp).toFixed(2)),
    updatedAt: data.time_last_update_utc ?? new Date().toISOString(),
    sourceUrl: 'https://boj.org.jm/market/foreign-exchange/indicative-rates/',
  };
}

export async function GET() {
  const [weatherResult, fxResult] = await Promise.allSettled([
    fetchWeather(),
    fetchFx(),
  ]);

  const weather: UtilityWeatherItem[] =
    weatherResult.status === 'fulfilled'
      ? weatherResult.value
      : [{ name: 'Montego Bay', tempC: 27, weatherCode: 2, isDay: true }];

  const fx: UtilityFxRates | null =
    fxResult.status === 'fulfilled' ? fxResult.value : null;

  const payload: UtilityPayload = { weather, fx };

  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800',
    },
  });
}
