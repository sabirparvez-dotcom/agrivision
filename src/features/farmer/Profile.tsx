import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { LogOut, RotateCcw, UserRound } from 'lucide-react';
import { useFarmer, useStore } from '@/store';
import { Button, Card, Field, inputCls, Segmented, Switch, toast } from '@/components/ui';
import { LANGS } from '@/components/Shell';
import type { Lang, Thresholds } from '@/types';
import { DEFAULT_THRESHOLDS } from '@/services/weather/safety';
import i18n from '@/i18n';
import { PageTitle } from './common';

export default function Profile() {
  const { t } = useTranslation();
  const farmer = useFarmer();
  const s = useStore((x) => x.settings);
  const logout = useStore((x) => x.logout);
  const reset = useStore((x) => x.resetDemo);
  const nav = useNavigate();
  return (
    <div className="space-y-4">
      <PageTitle title={t('profile.title')} />
      <Card>
        <div className="flex items-center gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary"><UserRound /></span>
          <div><p className="font-semibold">{farmer.name}</p><p className="text-sm text-muted">{farmer.village}, {farmer.district} · +91 {farmer.phone}</p></div>
        </div>
      </Card>
      <SettingsPanel />
      <Card title={t('settings.demo')}>
        <div className="space-y-2">
          <Button variant="secondary" icon={RotateCcw} className="w-full" onClick={() => { reset(); toast(t('settings.resetDone')); nav('/farmer'); }}>{t('settings.reset')}</Button>
          <Button variant="ghost" icon={LogOut} className="w-full" onClick={() => { logout(); nav('/farmer'); }}>{t('profile.logout')}</Button>
        </div>
      </Card>
      <p className="text-center text-xs text-muted">{t('settings.version', { mode: s.aiMode === 'mock' ? t('settings.mock') : t('settings.api') })}</p>
    </div>
  );
}

/** Shared by the farmer Profile and the Admin settings page. */
export function SettingsPanel({ advanced = true }: { advanced?: boolean }) {
  const { t } = useTranslation();
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  const thr = (k: keyof Thresholds, v: string) => set({ thresholds: { ...s.thresholds, [k]: Number(v) } });
  return (
    <>
      <Card title={t('settings.title')}>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-muted">{t('common.language')}</p>
            <Segmented label={t('common.language')} value={s.lang} onChange={(l: Lang) => { set({ lang: l }); void i18n.changeLanguage(l); }} options={LANGS.map((l) => ({ value: l.code, label: l.label }))} />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-muted">{t('settings.theme')}</p>
            <Segmented label={t('settings.theme')} value={s.theme} onChange={(v) => set({ theme: v })} options={[{ value: 'light', label: t('common.lightMode') }, { value: 'dark', label: t('common.darkMode') }]} />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-muted">{t('settings.textSize')}</p>
            <Segmented label={t('settings.textSize')} value={s.textSize} onChange={(v) => set({ textSize: v })} options={[{ value: 'md', label: t('settings.normal') }, { value: 'lg', label: t('settings.large') }]} />
          </div>
          <Switch id="voice" checked={s.voice} onChange={(v) => set({ voice: v })} label={t('settings.voice')} />
        </div>
      </Card>
      {advanced && (
        <Card title={t('settings.advanced')}>
          <div className="space-y-3">
            <Switch id="aimode" checked={s.aiMode === 'api'} onChange={(v) => set({ aiMode: v ? 'api' : 'mock' })} label={t('settings.realApi')} />
            {s.aiMode === 'api' && <Field label={t('settings.apiBase')} htmlFor="apibase" hint={t('settings.apiHint')}><input id="apibase" className={inputCls} value={s.apiBase} onChange={(e) => set({ apiBase: e.target.value })} /></Field>}
            <Switch id="weather" checked={s.weatherMode === 'live'} onChange={(v) => set({ weatherMode: v ? 'live' : 'mock' })} label={t('settings.liveWeather')} />
            {s.weatherMode === 'mock' && (
              <Segmented label={t('settings.scenario')} value={s.mockScenario} onChange={(v) => set({ mockScenario: v })} options={[{ value: 'auto', label: t('settings.auto') }, { value: 'safe', label: t('safety.level.safe') }, { value: 'caution', label: t('safety.level.caution') }, { value: 'unsafe', label: t('safety.level.unsafe') }]} />
            )}
            <details className="rounded-xl bg-surface-2 p-3">
              <summary className="min-h-[36px] cursor-pointer font-medium">{t('settings.thresholds')}</summary>
              <p className="mb-2 text-xs text-muted">{t('safety.disclaimer')}</p>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(DEFAULT_THRESHOLDS) as (keyof Thresholds)[]).map((k) => (
                  <Field key={k} label={t(`thr.${k}`)} htmlFor={`thr-${k}`}><input id={`thr-${k}`} type="number" className={inputCls} value={s.thresholds[k]} onChange={(e) => thr(k, e.target.value)} /></Field>
                ))}
              </div>
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => set({ thresholds: DEFAULT_THRESHOLDS })}>{t('settings.defaults')}</Button>
            </details>
          </div>
        </Card>
      )}
    </>
  );
}
