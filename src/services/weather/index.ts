import type { HourForecast, WeatherNow } from '@/types';

/** Mock weather scenarios for offline demos. "auto" follows the time of day so the gauge looks natural. */
export type MockScenario = 'auto' | 'safe' | 'caution' | 'unsafe';
export function mockWeather(scenario: MockScenario, now = new Date()): { now: WeatherNow; hours: HourForecast[] } {
  const base = { safe: { w: 6, r: 10, t: 26, h: 62 }, caution: { w: 12, r: 35, t: 31, h: 55 }, unsafe: { w: 19, r: 70, t: 33, h: 80 } };
  const hr = now.getHours();
  const pick = scenario === 'auto' ? (hr >= 11 && hr <= 15 ? 'caution' : 'safe') : scenario;
  const b = base[pick];
  const hours: HourForecast[] = Array.from({ length: 48 }, (_, i) => {
    const t = new Date(now.getTime() + i * 3600000); t.setMinutes(0, 0, 0);
    const h = t.getHours();
    const day = Math.sin(((h - 6) / 24) * Math.PI * 2); // warmer & windier mid-day
    return { time: t.toISOString(), windKmh: Math.max(2, b.w + day * 4), rainProb: Math.max(0, Math.min(100, b.r + (i > 20 && pick === 'unsafe' ? -40 : 0))), tempC: b.t + day * 4, humidity: Math.max(25, b.h - day * 12) };
  });
  return { now: { windKmh: b.w, gustKmh: b.w * 1.6, rainProb6h: b.r, tempC: b.t, humidity: b.h, source: 'mock', fetchedAt: now.toISOString() }, hours };
}

/** Live weather from Open-Meteo (free, no key). Throws on failure; callers fall back to mockWeather. */
export async function fetchWeather(lat: number, lng: number, signal?: AbortSignal): Promise<{ now: WeatherNow; hours: HourForecast[] }> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation_probability&forecast_days=2&timezone=auto&wind_speed_unit=kmh`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const d = await res.json();
  const hours: HourForecast[] = d.hourly.time.map((t: string, i: number) => ({
    time: new Date(t).toISOString(), windKmh: d.hourly.wind_speed_10m[i], rainProb: d.hourly.precipitation_probability[i] ?? 0, tempC: d.hourly.temperature_2m[i], humidity: d.hourly.relative_humidity_2m[i],
  }));
  const nowIdx = Math.max(0, hours.findIndex((h) => new Date(h.time) > new Date()) - 1);
  const rain6 = Math.max(...hours.slice(nowIdx, nowIdx + 6).map((h) => h.rainProb));
  return {
    now: { windKmh: d.current.wind_speed_10m, gustKmh: d.current.wind_gusts_10m, rainProb6h: rain6, tempC: d.current.temperature_2m, humidity: d.current.relative_humidity_2m, source: 'live', fetchedAt: new Date().toISOString() },
    hours,
  };
}
