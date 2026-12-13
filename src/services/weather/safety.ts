import type { HourForecast, Thresholds, WeatherNow } from '@/types';

export const DEFAULT_THRESHOLDS: Thresholds = { unsafeRain: 50, unsafeWind: 15, unsafeTemp: 35, cautionRain: 30, cautionWind: 10, cautionTemp: 30, cautionHumidity: 40 };
export type SafetyLevel = 'safe' | 'caution' | 'unsafe';
export interface Reason { key: string; params: Record<string, number> }

/** Spec §8 spray rules (general guidance — follow the product label and local agri advice). */
export function evaluateSpray(w: Pick<WeatherNow, 'windKmh' | 'rainProb6h' | 'tempC' | 'humidity'>, t: Thresholds = DEFAULT_THRESHOLDS): { level: SafetyLevel; reasons: Reason[] } {
  const unsafe: Reason[] = [], caution: Reason[] = [];
  if (w.rainProb6h >= t.unsafeRain) unsafe.push({ key: 'safety.r.rainHigh', params: { v: w.rainProb6h, t: t.unsafeRain } });
  else if (w.rainProb6h >= t.cautionRain) caution.push({ key: 'safety.r.rainSome', params: { v: w.rainProb6h } });
  if (w.windKmh > t.unsafeWind) unsafe.push({ key: 'safety.r.windHigh', params: { v: Math.round(w.windKmh), t: t.unsafeWind } });
  else if (w.windKmh >= t.cautionWind) caution.push({ key: 'safety.r.windSome', params: { v: Math.round(w.windKmh) } });
  if (w.tempC > t.unsafeTemp) unsafe.push({ key: 'safety.r.tempHigh', params: { v: Math.round(w.tempC), t: t.unsafeTemp } });
  else if (w.tempC >= t.cautionTemp) caution.push({ key: 'safety.r.tempSome', params: { v: Math.round(w.tempC) } });
  if (w.humidity < t.cautionHumidity) caution.push({ key: 'safety.r.humidityLow', params: { v: Math.round(w.humidity) } });
  if (unsafe.length) return { level: 'unsafe', reasons: [...unsafe, ...caution] };
  if (caution.length) return { level: 'caution', reasons: caution };
  return { level: 'safe', reasons: [{ key: 'safety.r.allGood', params: { v: Math.round(w.windKmh) } }] };
}

/** Next safe spray window in the next 36 h, preferring early morning (5–9 h) and evening (16–19 h). Falls back to the first "caution" hour. */
export function bestWindow(hours: HourForecast[], t: Thresholds = DEFAULT_THRESHOLDS, now = new Date()) {
  const upcoming = hours.filter((h) => new Date(h.time) > now).slice(0, 36);
  const score = (h: HourForecast, i: number) => {
    const rain6 = Math.max(...upcoming.slice(i, i + 6).map((x) => x.rainProb));
    return evaluateSpray({ windKmh: h.windKmh, rainProb6h: rain6, tempC: h.tempC, humidity: h.humidity }, t).level;
  };
  const preferred = (d: Date) => { const hr = d.getHours(); return (hr >= 5 && hr <= 9) || (hr >= 16 && hr <= 19); };
  for (const want of ['safe', 'caution'] as const) {
    const i = upcoming.findIndex((h, k) => preferred(new Date(h.time)) && score(h, k) === want);
    if (i >= 0) return { start: upcoming[i].time, end: new Date(new Date(upcoming[i].time).getTime() + 2 * 3600000).toISOString(), level: want };
  }
  return null;
}
