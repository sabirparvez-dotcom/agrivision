import { useCallback, useEffect } from 'react';
import { create } from 'zustand';
import type { HourForecast, WeatherNow } from '@/types';
import { fetchWeather, mockWeather } from '@/services/weather';
import { useStore } from '@/store';
import { useGuided } from '@/features/demo/guided';

interface WState { key: string; now?: WeatherNow; hours?: HourForecast[]; loading: boolean; fallback: boolean; error?: string }
const useW = create<WState>(() => ({ key: '', loading: false, fallback: false }));

/** Live Open-Meteo weather (cached 15 min) with automatic fallback to mock weather when offline or blocked. */
export function useWeather(lat: number, lng: number) {
  const mode = useStore((s) => s.settings.weatherMode);
  const scenario = useStore((s) => s.settings.mockScenario);
  const guided = useGuided((s) => s.running);
  const key = `${mode}:${scenario}:${lat.toFixed(2)},${lng.toFixed(2)}:${guided}`;
  const st = useW();
  const load = useCallback(async (force = false) => {
    const cur = useW.getState();
    if (!force && cur.key === key && cur.now && Date.now() - new Date(cur.now.fetchedAt).getTime() < 15 * 60000) return;
    if (mode === 'mock' || guided) {
      const m = mockWeather(guided ? 'safe' : scenario);
      useW.setState({ key, ...m, loading: false, fallback: false, error: undefined });
      return;
    }
    useW.setState({ key, loading: true });
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    try {
      const w = await fetchWeather(lat, lng, ctl.signal);
      useW.setState({ key, ...w, loading: false, fallback: false, error: undefined });
    } catch (e) {
      const m = mockWeather('auto');
      useW.setState({ key, ...m, loading: false, fallback: true, error: (e as Error).message });
    } finally {
      clearTimeout(timer);
    }
  }, [key, lat, lng, mode, scenario, guided]);
  useEffect(() => { void load(); }, [load]);
  return { ...st, refresh: () => load(true) };
}
